using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Entities
{
    public class Variable
    {
        public int id { get; set; }
        public string name { get; set; } = string.Empty;
        public string formula { get; set; } = string.Empty;
    }

    public class CpmData
    {
        public string cpm_variable_class { get; set; } = string.Empty;
        public int cpm_variable_class_id { get; set; }
        public List<Variable> Variables { get; set; } = new List<Variable>();

    }
}
