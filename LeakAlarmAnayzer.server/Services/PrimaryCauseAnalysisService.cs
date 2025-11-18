using Data.Repositories.Contracts;
using Microsoft.Extensions.Configuration;
using Services.Contracts;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services
{
    public class PrimaryCauseAnalysisService :IPrimaryCauseAnalysisService
    {
        private readonly IInputDataRepository _inputDataRepository;
        private readonly IConfiguration _configuration;
        public PrimaryCauseAnalysisService(IInputDataRepository inputDataRepository, IConfiguration configuration)
        {
            _inputDataRepository = inputDataRepository;
            _configuration = configuration;
        }


        public (string, List<DateTime> )AnalyzeBasicParameters(string csvFile, DateTime startDate, DateTime endTime)
        {
            string result = string.Empty;
            List<DateTime>  sortedTimes= new List<DateTime>();

            try
            {
                double VBBaselineAverage = 0.0, VBAlarmAverage = 0.0;
                double FBBaselineAverage = 0.0, FBAlarmAverage = 0.0;
                double PRBaselineAverage = 0.0, PRAlarmAverage = 0.0;
                Dictionary<string, List<(DateTime Time, double Value)>> data1;
                //////var ldParams = new List<string> { "FlowBalance", "PackingRate", "VolumeBalance" };
                //////var data = _inputDataRepository.LoadLDData(ldParams, csvFiles);
                ////if (!Convert.ToBoolean(_configuration["IsSingleInputFile"]))
                ////{
                ////    var ldParams = new List<string> { "FlowBalance", "PackingRate", "VolumeBalance" };

                ////    data1 = _inputDataRepository.LoadLDData(ldParams, csvFiles);
                ////}
                
                var data= _inputDataRepository.ReadParamSeries(csvFile,new List<string>(), true, false);
                
                sortedTimes = data["FlowBalance"].Select(x => x.Time).OrderBy(t => t).ToList();

                FBBaselineAverage = GetAverage(data, "FlowBalance", startDate, endTime, out FBAlarmAverage);
                PRBaselineAverage = GetAverage(data, "PackingRate", startDate, endTime, out PRAlarmAverage);
                VBBaselineAverage = GetAverage(data, "VolumeBalance", startDate, endTime, out VBAlarmAverage);

                double VBChange = VBAlarmAverage - VBBaselineAverage;
                double FBChange = FBAlarmAverage - FBBaselineAverage;
                double PRChange = PRAlarmAverage - PRBaselineAverage;

                if (Math.Abs(VBChange) <= 0.0)
                    return ("No Leak", sortedTimes);

                double totalChange = Math.Abs(VBChange);
                double FBPercentage = (Math.Abs(FBChange) / totalChange) * 100.0;
                double PRPercentage = (Math.Abs(PRChange) / totalChange) * 100.0;

                double averageThreshold = Convert.ToDouble(_configuration["MinPercentageChangeInVB"]);

                if (FBPercentage >= averageThreshold && PRPercentage >= averageThreshold && FBChange > 0.0 && PRChange < 0.0)
                    result = "Both";
                else if (FBPercentage >= averageThreshold && FBChange > 0.0)
                    result = "FlowBalance";
                else if (PRPercentage >= averageThreshold && PRChange < 0.0)
                    result = "PackingRate";
                else
                    result = "No Leak";
            }
            catch (Exception ex)
            {
                return (ex.Message, sortedTimes);
            }

            return (result, sortedTimes);
        }
        private static double GetAverage(Dictionary<string, List<(DateTime Time, double Value)>> data,string key, DateTime startDate,DateTime endTime,out double alarmAvg)
        {
            alarmAvg = 0.0;

            if (!data.TryGetValue(key, out var series) || series == null || series.Count < 2)
                return 0.0;

            var window = series
                .Where(p => p.Time >= startDate && p.Time <= endTime)
                .OrderBy(p => p.Time)
                .ToList();

            if (window.Count < 2)
                return 0.0;

            int half = window.Count / 2;
            double baselineAvg = window.Take(half).Average(p => p.Value);
            alarmAvg = window.Skip(half).Average(p => p.Value);

            return baselineAvg;
        }

    }
}
