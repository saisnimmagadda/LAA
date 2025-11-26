using Domain.DTOs;
using Domain.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.VisualBasic.FileIO;
using Parquet.Schema;
using Services;
using Services.Contracts;

namespace LeakAlarmAnayzer.server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DebugController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly IDataLoadingService _dataLoadingService;
        public DebugController(IConfiguration configuration, IDataLoadingService dataLoadingService)
        {
            _configuration = configuration;
            _dataLoadingService = dataLoadingService;
        }

        [HttpPost("Debugging")]
        public async Task<IActionResult> Debugging([FromBody] AnalyzeRequestDto request)
        {
            try
            {
                AnalyzeRequest analyzeRequest = _dataLoadingService.GetRequestData(request);
                //////List<string> fileNames = File.ReadAllLines(filePath)
                //////         .Select(line => line.Trim())
                //////         .ToList();
                List<string> fileNames = new List<string>() { "Primary Cause Result", "Instrument StartUps", "Instrument ShutDowns", "FlowRocs", "Formatted Operations Result", "OverLap Parameters Result_FB_OperationId 1","MagnitudeCalculations_FB_OperationId 1", "OverLap Parameters Result_FB_OperationId 2", "MagnitudeCalculations_FB_OperationId 2", "operationsCausality" };

                string safeDate = analyzeRequest.LeakStartTime.ToString("yyyy-MM-dd_HH-mm-ss");
                string csvResultsPath = analyzeRequest.Model + "_" + analyzeRequest.Vbs + "_" + analyzeRequest.AvgPeriod + "_" + safeDate;

                string drive = _configuration["LDSystemInstallationDrive"]!;
                string folderPath = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultsPath}";

                

                if (!Directory.Exists(folderPath))
                {
                    return Ok(new { success = false, errorMessage = $"Results folder not found: {folderPath}" });
                }

                var files = new List<DebugFileResultDto>();

                foreach (var fileName in fileNames)
                {
                    string csvPath = Path.Combine(folderPath, $"{fileName}.csv");
                    if (!System.IO.File.Exists(csvPath))
                        continue;

                    var rows = ReadCsv(csvPath);
                    if (rows.Count <= 1)
                        continue; // header only

                    string[] headers = rows[0];
                    var columnData = headers.ToDictionary(h => h, _ => new List<string?>());

                    for (int r = 1; r < rows.Count; r++)
                    {
                        var row = rows[r];
                        bool hasData = row.Any(v => !string.IsNullOrWhiteSpace(v));
                        if (!hasData)
                            continue;

                        for (int c = 0; c < headers.Length; c++)
                        {
                            string header = headers[c];
                            string? value = c < row.Length ? row[c] : null;
                            columnData[header].Add(value);
                        }
                    }

                    if (columnData.Values.All(list => list.Count < 1))
                        continue; // skip files with <=1 data row

                    files.Add(new DebugFileResultDto
                    {
                        FileName = fileName,
                        FileData = columnData
                    });
                }

                return Ok(new { success = true, files });

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return Ok(new { success = false, errorMessage = ex.Message });

            }


        }




        private static List<string[]> ReadCsv(string path)
        {
            var rows = new List<string[]>();
            using var parser = new TextFieldParser(path);
            parser.SetDelimiters(",");
            parser.HasFieldsEnclosedInQuotes = true;

            while (!parser.EndOfData)
            {
                rows.Add(parser.ReadFields() ?? Array.Empty<string>());
            }

            return rows;
        }
    }
}
