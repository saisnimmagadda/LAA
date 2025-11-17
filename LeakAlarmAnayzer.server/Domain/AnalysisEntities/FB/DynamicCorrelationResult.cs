using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class DynamicCorrelationResult
    {
        public int EventId { get; set; }
        public string EventType { get; set; } = string.Empty;
        public DateTime EventStartTime { get; set; }
        public DateTime EventEndTime { get; set; }
        public double MilePost { get; set; }
        public DateTime LeakStartTime { get; set; }
        public DateTime LeakEndTime { get; set; }
        public double LeakMilePost { get; set; }

        public List<string> EffectedMeters { get; set; } = new List<string>();
    }
}
