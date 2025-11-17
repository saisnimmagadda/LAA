using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public class TreeNode<T>
	{
		public string Key { get; init; } = default!;
		public string Label { get; init; } = default!;
		public string Type { get; init; } = default!;               // "group" | "instrument" | ...
		public T? Data { get; init; }                                // extra payload for leaves/groups
		public List<TreeNode<T>>? Children { get; init; }            // null for leaves
	}
}
