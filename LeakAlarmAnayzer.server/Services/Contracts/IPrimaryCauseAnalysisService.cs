using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface IPrimaryCauseAnalysisService
    {
        public (string, List<DateTime>) AnalyzeBasicParameters(string csvFile, DateTime startDate, DateTime endTime, string csvResultPath);

    }
}
