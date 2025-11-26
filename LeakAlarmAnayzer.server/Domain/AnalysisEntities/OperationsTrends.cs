using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities
{
    public class OperationsTrends
    {
        public string OperationName { get; set; }= string.Empty;
        public DateTime? StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public List<string> InstrumentsInvolved { get; set; } = new();

    }
}
