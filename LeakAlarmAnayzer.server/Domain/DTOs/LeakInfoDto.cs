using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace Domain.DTOs
{
    public class LeakInfoDto
    {
        [JsonPropertyOrder(1)]
        public int Id { get; set; }

        [JsonPropertyOrder(2)]
        public string Model { get; set; } = string.Empty;

        [JsonPropertyOrder(3)]
        public string VBS { get; set; } = string.Empty;

        [JsonPropertyOrder(4)]
        public string VbsAvgPeriod { get; set; } = string.Empty;

        [JsonPropertyOrder(5)]
        public string LeakSize { get; set; } = string.Empty;

        [JsonPropertyOrder(6)]
        public string LeakDistance { get; set; } = string.Empty;
        [JsonPropertyOrder(7)]
        public string LeakLeg { get; set; } = string.Empty;

        [JsonPropertyOrder(8)]

        public DateTime LeakStartTime { get; set; }

        [JsonPropertyOrder(9)]
        public DateTime? LeakEndTime { get; set; }

        [JsonPropertyOrder(10)]
        public int IsAnalyzed { get; set; } // assuming conversion from int
    }
}
