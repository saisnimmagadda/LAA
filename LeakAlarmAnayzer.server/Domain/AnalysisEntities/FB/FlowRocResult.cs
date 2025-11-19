using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class FlowRocResult
    {
        public string InstrumentName { get; set; } = string.Empty;
        public DateTime EventStartTime { get; set; }
        public DateTime EventEndTime { get; set; }
        public double SteadyStateTrueValue { get; set; } = 0.0;
    }
}
