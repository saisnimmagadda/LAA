using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult.ResultDTO
{
	public sealed class LeakInfoCellDto
	{
		public string Field { get; set; } = string.Empty;
		public string Value { get; set; } = string.Empty;
	}
}
