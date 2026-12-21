using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Kadr
{
    // All operations read one explicitly selected file. No shell, playlist or URL inputs.
    internal sealed class Decoder
    {
        readonly string executable;
        const string Formats = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegvideo,mpegts,asf,flv,ogg,m4v,h264,hevc,vob,rm,mxf,gif,ivf,vc1";
        public Decoder(string path) { executable = path; }

        static string Seconds(long ms) =>
            (ms / 1000m).ToString("0.000", CultureInfo.InvariantCulture);

        static string Arguments(string file, long ms)
        {
            if (file.Contains("\"") || file.StartsWith(@"\\") || ms < 0 || !File.Exists(file))
                throw new InvalidDataException();
            var seek = ms > 0 ? "-ss " + Seconds(ms) + " " : "";
            return "-hide_banner -nostdin -nostats -loglevel info -protocol_whitelist file " +
                "-format_whitelist " + Formats + " -threads 4 " +
                seek + "-i \"" + file + "\" -map 0:V:0 -an -sn -dn -map_metadata -1 -threads 2 ";
        }

        static string Resize(int side)
        {
            if (side == 0) return "";
            if (side < 32 || side > 2048) throw new InvalidDataException();
            return "scale='min(" + side + ",iw)':'min(" + side +
                ",ih)':force_original_aspect_ratio=decrease:flags=bicubic";
        }

        async Task<string> Run(string args, Func<Stream, Task> read, CancellationToken token)
        {
            token.ThrowIfCancellationRequested();
            using (var proc = new Process())
            {
                proc.StartInfo = new ProcessStartInfo(executable, args) {
                    CreateNoWindow = true, UseShellExecute = false,
                    RedirectStandardOutput = true, RedirectStandardError = true
                };
                proc.StartInfo.EnvironmentVariables.Remove("FFREPORT");
                proc.Start();
                Action stop = () => { try { if (!proc.HasExited) proc.Kill(); } catch { } };
                using (token.Register(stop))
                {
                    try {
                        var log = proc.StandardError.ReadToEndAsync();
                        await read(proc.StandardOutput.BaseStream).ConfigureAwait(false);
                        string text = await log.ConfigureAwait(false);
                        proc.WaitForExit();
                        token.ThrowIfCancellationRequested();
                        if (proc.ExitCode != 0) throw new InvalidDataException();
                        return text;
                    }
                    finally { stop(); }
                }
            }
        }

        public async Task<long> Duration(string file, CancellationToken token)
        {
            string args = Arguments(file, 0);
            var log = await Run(args + "-frames:v 1 -c:v copy -f null -", s => Task.CompletedTask, token);
            var match = Regex.Match(log, @"Duration: (\d+):(\d+):(\d+)\.(\d+)");
            if (match.Success) {
                Func<int, long> part = i => long.Parse(match.Groups[i].Value, CultureInfo.InvariantCulture);
                var ms = ((part(1) * 60 + part(2)) * 60 + part(3)) * 1000 +
                    long.Parse(match.Groups[4].Value.PadRight(3, '0').Substring(0, 3));
                if (ms > 0) return ms;
            }
            // Elementary MPEG-4 streams often lack a duration. Scan packets without encoding them.
            long last = 0;
            await Run(args + "-progress pipe:1 -c:v copy -f null -", async stream => {
                using (var lines = new StreamReader(stream)) {
                    string line;
                    while ((line = await lines.ReadLineAsync().ConfigureAwait(false)) != null)
                        if (line.StartsWith("out_time_us=") && long.TryParse(line.Substring(12), out long us))
                            last = Math.Max(last, us / 1000);
                }
            }, token);
            if (last == 0) throw new InvalidDataException();
            return last;
        }

        public async Task<byte[]> Frame(string file, long ms, int side, CancellationToken token, int retry = 0)
        {
            string filter = side == 0 ? "" : "-vf \"" + Resize(side) + "\" ";
            using (var data = new MemoryStream()) {
                await Run(Arguments(file, ms) + filter +
                    "-frames:v 1 -c:v png -compression_level 1 -f image2pipe pipe:1", async stream => {
                    var bytes = new byte[65536];
                    int n;
                    while ((n = await stream.ReadAsync(bytes, 0, bytes.Length, token).ConfigureAwait(false)) > 0) {
                        if (data.Length + n > 100 * 1024 * 1024) throw new InvalidDataException();
                        data.Write(bytes, 0, n);
                    }
                }, token);
                if (data.Length == 0 && ms > 0 && retry < 4) {
                    // A seek between the final presentation timestamp and EOF can return no frame.
                    int rewind = new[] { 40, 100, 400, 1000 }[retry];
                    return await Frame(file, Math.Max(0, ms - rewind), side, token, retry + 1);
                }
                if (data.Length < 24) throw new InvalidDataException();
                return data.ToArray();
            }
        }

        // Send a bounded preview stream to the player. Exports always decode from the original.
        public Task Play(string path, long ms, Func<string, long, Task> send, CancellationToken token)
        {
            string args = Arguments(path, ms) + "-vf \"fps=12," + Resize(960) +
                "\" -c:v mjpeg -q:v 4 -flush_packets 1 -f image2pipe pipe:1";
            return Run(args, async stream => {
                var chunk = new byte[65536];
                long index = 0;
                var clock = new Stopwatch();
                int count, previous = -1;
                using (var jpg = new MemoryStream()) {
                    while ((count = await stream.ReadAsync(chunk, 0, chunk.Length, token).ConfigureAwait(false)) > 0) {
                        int start = 0;
                        for (int i = 0; i < count; i++) {
                            int current = chunk[i];
                            if (previous == 255 && current == 217) {
                                jpg.Write(chunk, start, i + 1 - start);
                                if (!clock.IsRunning) clock.Start();
                                var wait = index * 1000 / 12 - clock.ElapsedMilliseconds;
                                if (wait > 0) await Task.Delay((int)wait, token).ConfigureAwait(false);
                                await send(Convert.ToBase64String(jpg.GetBuffer(), 0, (int)jpg.Length),
                                    ms + index++ * 1000 / 12).ConfigureAwait(false);
                                jpg.SetLength(0);
                                start = i + 1;
                            }
                            previous = current;
                        }
                        jpg.Write(chunk, start, count - start);
                        if (jpg.Length > 8000000) throw new InvalidDataException();
                    }
                }
            }, token);
        }
    }
}
