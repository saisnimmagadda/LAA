using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class RateOfChanges
    {
        private readonly CommonOperations _commonOperations;
        private readonly IConfiguration _configuration;
        public RateOfChanges(CommonOperations commonOperations, IConfiguration configuration)
        {
            _commonOperations = commonOperations;
            _configuration = configuration;
        }

        public (List<RocAnalysisResult>, List<(DateTime Time, double Average)>) ROCCheck(string instrument, List<(DateTime Time, double Value)> data, List<InstrumentConnectionEvent> connectionEvents)
        {
            List<(DateTime Time, double Average)> averages = new List<(DateTime Time, double Average)>();
            var rocResults = new List<RocAnalysisResult>();

            if (data.Count == 0) return (rocResults, averages);
            int movingAvgSeconds = int.Parse(_configuration["RocMovingAveragePeriodInSeconds"]!);
            int windowSize = movingAvgSeconds / 5; ///60 = 5 min
            int consecutiveJumpCount = 0;
            DateTime? firstJumpTime = null;
            double? previousAvg = null;
            bool firstTimeStampNoted = false;



            try
            {
                for (int i = 0; i < data.Count; i++)
                {
                    double currentAvg;
                    bool isAllConnected = false;
                    if (i + 1 < windowSize)
                    {
                        // For first 60 entries: average from start to current
                        var dataPoints = data.Take(i + 1).ToList();
                        isAllConnected = dataPoints.All(r => connectionEvents.Any(e => e.InstrumentName == instrument && e.Timestamp == r.Time && e.IsConnected));
                        currentAvg = data.Take(i + 1).Select(d => d.Value).Average();
                    }
                    else
                    {
                        var dataPoints = data.Skip(i + 1 - windowSize).Take(windowSize).ToList();
                        isAllConnected = dataPoints.All(r => connectionEvents.Any(e => e.InstrumentName == instrument && e.Timestamp == r.Time && e.IsConnected));
                        // After 60 entries: moving average of last 60
                        currentAvg = data.Skip(i + 1 - windowSize).Take(windowSize).Select(d => d.Value).Average();
                    }
                    averages.Add((data[i].Time, currentAvg));

                    if (previousAvg != null)
                    {
                        double percentDiff = (currentAvg - previousAvg.Value) / previousAvg.Value * 100;
                        ////bool isCurrentTimeConnceted= connectionEvents.Any(r=>r.InstrumentName==instrument && r.IsConnected && r.Timestamp == data[i].Time);
                        ////bool isPreviousTimeConnected= connectionEvents.Any(r=>r.InstrumentName==instrument && r.IsConnected && r.Timestamp == data[i-1].Time);
                        if (Math.Abs(percentDiff) > 0.1 && isAllConnected) ///0.5 
                        {
                            consecutiveJumpCount++;
                            if (consecutiveJumpCount == 1)
                                firstJumpTime = data[i - 1].Time;

                            if (consecutiveJumpCount >= 6 && !firstTimeStampNoted) //6 scans=30sec, 60 scans= 5min
                            {
                                var rocEvent = new RocAnalysisResult
                                {
                                    Timestamp = firstJumpTime,
                                    InstrumentName = instrument,
                                    FlowChangeType = percentDiff > 0 ? "IncreaseFlow" : "DecreaseFlow"
                                };

                                rocResults.Add(rocEvent);
                                firstTimeStampNoted = true;

                            }

                        }
                        else
                        {
                            consecutiveJumpCount = 0;
                            firstJumpTime = null;
                            firstTimeStampNoted = false;
                        }
                    }

                    previousAvg = currentAvg;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return (rocResults, averages);


        }

        public void SaveRocResultsToCsv(List<RocAnalysisResult> rocResults, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns
                dataTable.Columns.Add("Timestamp", typeof(string)); // Formatted string
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("FlowChangeType", typeof(string));
                dataTable.Columns.Add("Date", typeof(string)); // Date only
                dataTable.Columns.Add("Time", typeof(string)); // Time only

                // Add data rows with enhanced formatting
                foreach (var result in rocResults)
                {
                    if (result.Timestamp.HasValue)
                    {
                        dataTable.Rows.Add(
                            result.Timestamp.Value.ToString("yyyy-MM-dd HH:mm:ss"), // Full timestamp
                            result.InstrumentName,
                            result.FlowChangeType,
                            result.Timestamp.Value.ToString("yyyy-MM-dd"), // Date only
                            result.Timestamp.Value.ToString("HH:mm:ss")    // Time only
                        );
                    }
                    else
                    {
                        // Handle null timestamp
                        dataTable.Rows.Add(
                            "N/A", // No timestamp available
                            result.InstrumentName,
                            result.FlowChangeType,
                            "N/A",
                            "N/A"
                        );
                    }
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    fileName, csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }


    }
}
