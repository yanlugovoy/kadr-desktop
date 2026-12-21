using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;
using Kadr;

class DecoderTest
{
    static async Task Main(string[] args)
    {
        var decoder = new Decoder("ffmpeg");
        string path = Path.GetFullPath(args[0]);
        using var cts = new CancellationTokenSource(30000);
        var token = cts.Token;
        if (args.Length > 1) {
            var data = await decoder.Frame(path, long.Parse(args[1]), int.Parse(args[2]), token);
            Console.WriteLine(JsonSerializer.Serialize(new { png = Convert.ToBase64String(data) }));
            return;
        }
        long duration = await decoder.Duration(path, token);
        if (duration < 1) throw new Exception("No duration");
        var first = await decoder.Frame(path, 0, 0, token);
        var last = await decoder.Frame(path, duration - 1, 432, token);
        if (first[1] != 'P' || last[1] != 'P') throw new Exception("Invalid PNG");
        int seen = 0;
        try {
            await decoder.Play(path, 0, (jpg, time) => {
                if (!jpg.StartsWith("/9j/")) throw new Exception("Invalid JPEG");
                if (++seen == 3) cts.Cancel();
                return Task.CompletedTask;
            }, token);
        } catch (OperationCanceledException) when (seen == 3) {}
        if (seen < 1) throw new Exception("No preview");
        Console.WriteLine(JsonSerializer.Serialize(new { duration, seen }));
    }
}
