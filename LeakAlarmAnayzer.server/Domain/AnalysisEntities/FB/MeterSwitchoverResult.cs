using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class MeterSwitchoverResult
    {

        public DateTime SwitchoverTime { get; set; }
        public string TriggerMeter { get; set; } = string.Empty; // The meter that triggered the switchover
        public List<string> RelatedMeters { get; set; } = new List<string>(); // Meters that responded
        public string MeterType { get; set; } = string.Empty; // "Supply" or "Delivery"

    }
}
