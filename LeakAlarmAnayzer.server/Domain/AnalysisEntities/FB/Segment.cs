using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class Segment
    {
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
        public List<(DateTime Time, double Value)> DataPoints { get; set; } = new();
    }
}
