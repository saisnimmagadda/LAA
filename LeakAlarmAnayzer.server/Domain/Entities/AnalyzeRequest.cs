using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class AnalyzeRequest
    {
        public int Id { get; set; }
        public string Model { get; set; } = string.Empty;
        public string Vbs { get; set; } = string.Empty;
        public string AvgPeriod { get; set; } = string.Empty;

        public string LeakSize { get; set; } = string.Empty;
        public double LeakMilePost { get; set; } 
        public string LeakLeg { get; set; } = string.Empty;
        public DateTime LeakStartTime { get; set; }
        public DateTime LeakEndTime { get; set; }
    }
}
