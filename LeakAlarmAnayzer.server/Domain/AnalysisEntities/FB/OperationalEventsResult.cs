using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class OperationalEventsResult
    {
        public DateTime Timestamp { get; set; }
        public bool VBSStartUp { get; set; }
        public bool VBSShutDown { get; set; }
        public bool ROC { get; set; }
        public bool MeterSwitched { get; set; }
        public bool MeterConnected { get; set; }
        public bool MeterDisconnected { get; set; }
    }
}
