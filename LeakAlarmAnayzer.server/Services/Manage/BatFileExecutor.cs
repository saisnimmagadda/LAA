using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Security.Principal;
using System.Text;
using System.Threading.Tasks;

namespace Services.Manage
{
    public class BatFileExecutor
    {
        public BatFileExecutor() { }

        /// <summary>
        /// Reads each command from a batch file line by line.
        /// </summary>
        private static async Task<List<string>> ReadCommandsFromFileAsync(string batFile)
        {
            var commands = new List<string>();

            using (var reader = new StreamReader(batFile))
            {
                string? line;
                while ((line = await reader.ReadLineAsync()) != null)
                {
                    if (!string.IsNullOrWhiteSpace(line))
                        commands.Add(line.Trim());
                }
            }
            return commands;
        }

        /// <summary>
        /// Executes a single command in cmd.exe, waits for it to finish, and logs output/errors.
        /// </summary>
        public async Task ExecuteCommandAsync(string command)
        {
            try
            {
                // Ensure we wrap the command in quotes for cmd.exe
                var escapedCommand = $"/c \"{command}\"";

                var processStartInfo = new ProcessStartInfo
                {
                    FileName = "cmd.exe",
                    Arguments = escapedCommand,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };

                using (var process = new Process { StartInfo = processStartInfo })
                {
                    process.OutputDataReceived += (sender, e) =>
                    {
                        if (!string.IsNullOrEmpty(e.Data))
                            Console.WriteLine($"[OUTPUT] {e.Data}");
                    };

                    process.ErrorDataReceived += (sender, e) =>
                    {
                        if (!string.IsNullOrEmpty(e.Data))
                            Console.WriteLine($"[ERROR] {e.Data}");
                    };

                    process.Start();
                    process.BeginOutputReadLine();
                    process.BeginErrorReadLine();

                    await process.WaitForExitAsync();
                }

                Console.WriteLine($"Command finished: {command}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[EXCEPTION] {ex.Message}");
            }
        }

        /// <summary>
        /// Runs each command from the batch file sequentially.
        /// </summary>
        public async Task RunBatchFileAsync(string batFile)
        {
            if (!File.Exists(batFile))
            {
                Console.WriteLine($"Batch file not found: {batFile}");
                return;
            }

            var commands = await ReadCommandsFromFileAsync(batFile);

            foreach (var cmd in commands)
            {
                await ExecuteCommandAsync(cmd);
            }

            Console.WriteLine("✅ All commands executed.");
        }

        /// <summary>
        /// Checks if the current process is running with Administrator privileges.
        /// </summary>
        ////private static bool IsUserAdmin()
        ////{
        ////    using (var identity = WindowsIdentity.GetCurrent())
        ////    {
        ////        var principal = new WindowsPrincipal(identity);
        ////        return principal.IsInRole(WindowsBuiltInRole.Administrator);
        ////    }
        ////}

        ////private async Task ExecuteCommandAsync(string command)
        ////{
        ////    // Extract executable and arguments if needed
        ////    ///var executable = ExtractExecutable(command);
        ////    ///var arguments = ExtractArguments(command);

        ////    try
        ////    {
        ////        if (IsUserAdmin())
        ////        {
        ////            ProcessStartInfo psi = new ProcessStartInfo
        ////            {
        ////                FileName = "cmd.exe",
        ////                Arguments = "/c " + command,
        ////                //Verb = "runas",  // Run as administrator
        ////                UseShellExecute = true,
        ////                CreateNoWindow = true,
        ////                WindowStyle = ProcessWindowStyle.Hidden
        ////            };

        ////            Process process = new Process { StartInfo = psi };
        ////            process.Start();
        ////           ///process.WaitForExit();
        ////            await Task.Run(() => process.WaitForExit());
        ////        }
        ////        else
        ////        {
        ////            ProcessStartInfo psi = new ProcessStartInfo
        ////            {
        ////                FileName = "cmd.exe",
        ////                Arguments = "/c " + command,
        ////                Verb = "runas",  // Run as administrator
        ////                UseShellExecute = true,
        ////                CreateNoWindow = true,
        ////                WindowStyle = ProcessWindowStyle.Hidden
        ////            };

        ////            Process process = new Process { StartInfo = psi };
        ////            process.Start();
        ////            ///process.WaitForExit();
        ////            await Task.Run(() => process.WaitForExit());
        ////        }

        ////    }
        ////    catch (Exception ex)
        ////    {
        ////        Console.WriteLine("Error: " + ex.Message);
        ////    }
        ////}

        ////static bool IsUserAdmin()
        ////{
        ////    using (var identity = System.Security.Principal.WindowsIdentity.GetCurrent())
        ////    {
        ////        var principal = new System.Security.Principal.WindowsPrincipal(identity);
        ////        return principal.IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
        ////    }
        ////}
        ////private static async Task<List<string>> ReadCommandsFromFileAsync(string batFile)
        ////{

        ////    var commands = new List<string>();

        ////    using (var reader = new StreamReader(batFile))
        ////    {
        ////        string line;
        ////        while ((line = await reader.ReadLineAsync()) != null)
        ////        {
        ////            commands.Add(line);
        ////        }
        ////    }

        ////    return commands;
        ////}
        ////public async Task RunBatchFileAsync(string batFile)
        ////{
        ////    var commands = await ReadCommandsFromFileAsync(batFile);

        ////    // Execute commands in parallel
        ////    var tasks = commands.Select(ExecuteCommandAsync).ToList();
        ////    ///var tasks= ExecuteCommandAsync(commands[0]);
        ////    await Task.WhenAll(tasks);
        ////}

    }
}
