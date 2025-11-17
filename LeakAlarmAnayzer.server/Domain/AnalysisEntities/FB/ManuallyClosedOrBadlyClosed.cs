using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class ManuallyClosedOrBadlyClosed
    {
        public string InstrumentName { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
        public double DurationMinutes { get; set; }
        public int QualityType { get; set; } // -1 for manually closed, 2 for bad quality
    }
}
