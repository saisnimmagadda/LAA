using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities.FB
{
    public class NotGoodQualityInfo
    {
        public string InstrumentName { get; set; }=string.Empty;
        public string Quality {  get; set; }=string.Empty;
        public DateTime? StartTime {  get; set; }
        public DateTime? EndTime { get; set; }
    }
}
