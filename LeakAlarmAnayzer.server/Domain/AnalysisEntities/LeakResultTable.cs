using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities
{
    public class LeakResultTable
    {
        public string PrimaryCause { get; set; } = string.Empty;
        public int OperationId { get; set; }
        public string OperationType { get; set; } = string.Empty;
        public string OperationDuration { get; set; } = string.Empty;
        public List<string> EffectedFlowMeters { get; set; } = new List<string>();

    }
}
