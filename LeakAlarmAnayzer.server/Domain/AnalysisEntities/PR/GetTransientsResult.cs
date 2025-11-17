using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.PR
{
    public class GetTransientsResult
    {
        public int Id { get; set; }
        public string InstrumentName { get; set; } = string.Empty;
        public DateTime? TransientStartTime { get; set; }
        public DateTime? TransientEndTime { get; set; }
        public List<double> HighMagnitudes { get; set; } = new List<double>();
        public double MilePost { get; set; }
        public string LegName { get; set; } = string.Empty;
    }
}
