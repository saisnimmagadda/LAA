using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public  class GroupConfig
	{
		public string Name { get; set; } = string.Empty;
		public List<string> ChildName { get; set; } = new();
	}
}
