using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.PR
{
    public class PumpOrValveStateDetectionResult
    {
        public bool IsPumpStateDetected { get; set; }
        public bool IsValveStateDetected { get; set; }
        public string InstrumentName { get; set; } = string.Empty;
        public bool IsGoodQuality { get; set; }
        public DateTime DetectedTime { get; set; }
        public string LegName { get; set; } = string.Empty;
        public double MilePost { get; set; }
    }
}
