using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.AnalysisEntities
{
    public class AffectedInstrumentsDetailsTable
    {
        public int OperationId { get; set; }
        public string OperationType { get; set; } = string.Empty;
        public List<string> DeviceName { get; set; } = new List<string>();

        public DateTime? StartTime { get; set; }
        public DateTime? EndTime { get; set; }
    }
}
