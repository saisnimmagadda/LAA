using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class RocAnalysisResult
    {
        public DateTime? Timestamp { get; set; }
        public string InstrumentName { get; set; } = string.Empty;
        public string FlowChangeType { get; set; } = string.Empty; // "IncreaseFlow" or "DecreaseFlow"
    }
}
