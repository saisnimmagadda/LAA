using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.PR
{
    public class ScraperDetectionResult
    {
        public bool IsScraperDetected { get; set; }
        public bool IsScraperLaunched { get; set; }
        public bool IsScraperRecieved { get; set; }
        public string InstrumentName { get; set; } = string.Empty;

        public bool IsGoodQuality { get; set; }
        public DateTime? StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public string LegName { get; set; } = string.Empty;
        public double MilePost { get; set; }
    }
}
