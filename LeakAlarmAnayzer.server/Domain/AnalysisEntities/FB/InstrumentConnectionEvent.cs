using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class InstrumentConnectionEvent
    {
        public DateTime Timestamp { get; set; }
        public string InstrumentName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty; // "Connected" or "Disconnected"
        public bool IsConnected { get; set; }
        public bool IsSupply { get; set; }
    }
}
