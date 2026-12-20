using System;
using System.Diagnostics;
using System.IO;

// The portable Windows archive keeps Node next to the CLI. Preserve the original
// argument string after the executable name so quotes and empty arguments survive.
class Mink {
    static int Main() {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string line = Environment.CommandLine.TrimStart();
        int end = line.StartsWith("\"") ? line.IndexOf('"', 1) + 1 : line.IndexOf(' ');
        string args = end > 0 ? line.Substring(end) : "";
        string cli = Path.Combine(root, @"node_modules\@yaroslavlky\mink\dist\index.js");
        var info = new ProcessStartInfo(Path.Combine(root, "node.exe"), "\"" + cli + "\"" + args);
        info.UseShellExecute = false;
        Console.CancelKeyPress += (sender, e) => { e.Cancel = true; };
        using (var child = Process.Start(info)) {
            child.WaitForExit();
            return child.ExitCode;
        }
    }
}
