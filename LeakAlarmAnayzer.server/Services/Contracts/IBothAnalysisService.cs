using Domain.AnalysisEntities;
using Domain.Entities;
using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface IBothAnalysisService
    {
        public AnalysisResult BothAnalysis(VbsInformation vbsInfo, string csvFileName, AnalyzeRequest analyzeRequest, ConfigurationData configData,
                                                                                                                       MultiDiGraph graph, DateTime secondCycleStartTime, string csvResultsPath, DateTime firstCycleDate, List<DateTime> ldTimes);
    }
}
