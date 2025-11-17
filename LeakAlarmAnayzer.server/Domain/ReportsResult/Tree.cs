using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.ReportsResult
{
	public static class Tree
	{
		public static TreeNode<T> Group<T>(string key, string label, IEnumerable<TreeNode<T>> children) =>
			new() { Key = key, Label = label, Type = "group", Children = children.ToList() };

		public static TreeNode<T> Leaf<T>(string key, string label, T data) =>
			new() { Key = key, Label = label, Type = "instrument", Data = data, Children = null };
	}
}
