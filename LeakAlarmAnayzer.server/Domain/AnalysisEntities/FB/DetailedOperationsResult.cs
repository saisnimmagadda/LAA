using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class DetailedOperationsResult
    {
        public int Id { get; set; }
        public string EventType { get; set; } = string.Empty;

        public DateTime EventStartTime { get; set; }
        public DateTime EventEndTime { get; set; }
        public TimeSpan Delta { get; set; }
        public List<string> EffectedSupplyMeters { get; set; } = new List<string>();
        public List<string> EffectedDeliveryMeters { get; set; } = new List<string>();
        public Double HighMagnitudePercentage { get; set; }
        public Double MilePost { get; set; }

    }
}
