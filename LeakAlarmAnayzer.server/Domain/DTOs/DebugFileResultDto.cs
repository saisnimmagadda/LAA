using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.DTOs
{
    public class DebugFileResultDto
    {
        public string FileName { get; set; } = string.Empty;
        public Dictionary<string, List<string?>> FileData { get; set; } = new();
    }
}
