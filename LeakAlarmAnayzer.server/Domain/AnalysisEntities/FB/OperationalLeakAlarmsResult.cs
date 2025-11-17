using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class OperationalLeakAlarmsResult
    {

        /// <summary>
        /// public int Rank { get; set; }
        /// </summary>

        public int OperationId { get; set; }
        public string EventType { get; set; } = string.Empty;
        public double EventMilePost { get; set; }
        public double WaveSpeed { get; set; }
        public double Lm { get; set; }
        public int Propagation { get; set; }

        public int MemoryTime { get; set; }
        public DateTime DialatedWindowStartTime { get; set; }
        public DateTime DialatedWindowEndTime { get; set; }

        public double OverLap { get; set; }
        public DateTime ImpactEndDate { get; set; }
        public double Magnitude { get; set; }
        public double Normalize { get; set; }
        public double CausalityScore { get; set; }
        public int TransientId { get; set; } = 0;
    }
}
