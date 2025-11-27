using Domain.AnalysisEntities.FB;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities
{
    public class AnalysisResult
    {
        public string ResultMessage { get; set; }= string.Empty;
        public DataTable CausalityTable { get; set; } = new();
        public List<string> EffectedInstruments {  get; set; }= new();
        public List<string> EffectedQualities {  get; set; }= new();
        public List<AffectedInstrumentsDetailsTable> AffectedInstrumentsTbale { get; set; } = new();
        public List<LeakResultTable> LeakResultsTable { get; set; } = new();
        
        public List<OperationsTrends> OperationalTrends {  get; set; } = new();

        public List<NotGoodQualityInfo> NotGoodQualityInfos { get; set; } = new();

        public List<OperationsInstruments> OperationsEffectedInstruments { get; set; } = new();
    }
}
