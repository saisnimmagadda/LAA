using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class FlowMetersIsolationResult
    {
        public int Id { get; set; }
        public string ValveName { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
        public double DurationInMinutes { get; set; }
        public int ValveQuality { get; set; }
        public string VbsName { get; set; } = string.Empty;
        public DateTime? VbsStartUpTime { get; set; }
        public List<string> ConnectedSupplyList { get; set; } = new List<string>();
        public string EffectedFlowMeter { get; set; } = string.Empty;
        public DateTime? EffectedFlowMeterStartUpTime { get; set; }
        public bool IsAnyDeliveryConnectedToVbs { get; set; }
        public bool IsFlowMeterEffectedInVbsStartUp { get; set; }

        public bool IsFlowMeterEffectedInConnectionDisconnection { get; set; }

        public bool IsFlowMeterEffectedInMeterSwitchOver { get; set; }
        public double MilePost { get; set; }
    }
}
