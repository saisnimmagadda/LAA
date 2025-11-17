using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class LeaksInfo
    {
        [Key]
        public int Id { get; set; }
        public string Model { get; set; } = string.Empty;
        public string VBS { get; set; } = string.Empty;
        public string VbsAvgPeriod { get; set; } = string.Empty;
        public string LeakSize { get; set; } = string.Empty;
        public string LeakDistance { get; set; } = string.Empty;
        public string LeakLeg { get; set; } = string.Empty;
        public DateTime LeakStartTime { get; set; }
        public DateTime? LeakEndTime { get; set; }
        public int IsAnalyzed { get; set; }
    }
}
