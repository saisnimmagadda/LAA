using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class AdvancedQualityAnalysisResults
    {
        public string InstrumentName { get; set; } = string.Empty;
        public List<string> Quality { get; set; } = new List<string>();
        public string EffectedByValve { get; set; } = string.Empty;
        public string ValveStateOneMinute { get; set; } = string.Empty;
        public List<double> FlowValues { get; set; } = new List<double>();
        public List<string> EffectedFlowMeters { get; set; } = new List<string>();


    }
}
