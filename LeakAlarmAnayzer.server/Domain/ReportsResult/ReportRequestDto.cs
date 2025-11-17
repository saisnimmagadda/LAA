using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public class ReportRequestDto
	{
		[Required] public string Model { get; set; } = string.Empty;
		[Required] public string Vbs { get; set; } = string.Empty;
		[Required] public string AvgPeriod { get; set; } = string.Empty;

		[Required] public string LeakSize { get; set; } = string.Empty;
		[Required] public string LeakDistance { get; set; } = string.Empty;
		[Required] public string LeakLeg { get; set; } = string.Empty;

		// Make times nullable so [Required] actually validates presence
		[Required] public DateTime StartTime { get; set; }
		[Required] public DateTime EndTime { get; set; }
	}
}
