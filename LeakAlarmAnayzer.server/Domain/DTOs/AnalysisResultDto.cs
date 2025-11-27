using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.DTOs
{
    public class AnalysisResultDto
    {
        public string LeakResult { get; set; } = string.Empty;
        public string LeakInfo { get; set; } = string.Empty;
        public List<string> EffectedInstruments { get; set; } = new List<string>();
        public List<string> EffectedQualities { get; set; } = new List<string>();
        public DataTable CausalityTable { get; set; } = new DataTable();
        public List<AffectedInstrumentsDetailsTable> EffectedInstrumentsTable { get; set; } = new List<AffectedInstrumentsDetailsTable>();
        public List<LeakResultTable> LeakResultTable { get; set; } = new List<LeakResultTable>();
        public List<OperationsTrends> OperationalTrends { get; set; } = new();
        public List<NotGoodQualityInfo> NotGoodQualityInfos { get; set; } = new();
        public List<OperationsInstruments> OperationsEffectedInstruments { get; set; } = new();

    }
}
