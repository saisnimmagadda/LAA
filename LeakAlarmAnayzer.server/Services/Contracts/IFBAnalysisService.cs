using Domain.AnalysisEntities;
using Domain.Entities;
using InstrumentsRetriever;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Contracts
{
    public interface IFBAnalysisService
    {
        public AnalysisResult FBAnalysis(VbsInformation vbsInfo, string csvFileName, AnalyzeRequest analyzeRequest, ConfigurationData configData,
                                                                                                                        MultiDiGraph graph, DateTime secondCycleStartTime, string csvResultsPath, DateTime firstCycleDate, List<DateTime> ldTimes);
    }
}
