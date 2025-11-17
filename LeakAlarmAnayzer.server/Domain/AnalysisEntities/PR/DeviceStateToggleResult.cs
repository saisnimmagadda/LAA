using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.PR
{
    public class DeviceStateToggleResult
    {
        public string EventType { get; set; } = string.Empty;
        public string InstrumentName { get; set; } = string.Empty;
        public bool IsGoodQuality { get; set; }
        public DateTime ToggleStart { get; set; }
        public DateTime ToggleEnd { get; set; }
        public string LegName { get; set; } = string.Empty;
        public double MilePost { get; set; }
        public int NumberOfCycles { get; set; }
    }
}
