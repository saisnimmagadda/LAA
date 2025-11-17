using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Manage
{
    public static class DataTableHelper
    {
        /// <summary>
        /// Renames a column in a DataTable.
        /// </summary>
        /// <param name="dataTable">The DataTable containing the column to rename.</param>
        /// <param name="oldColumnName">The current name of the column to rename.</param>
        /// <param name="newColumnName">The new name to assign to the column.</param>
        /// <exception cref="ArgumentException">Thrown when the column with the specified old name does not exist in the DataTable.</exception>
        public static void RenameDataTableColumn(DataTable dataTable, string oldColumnName, string newColumnName)
        {
            var column = dataTable.Columns[oldColumnName];

            if (column != null)
            {
                column.ColumnName = newColumnName;
            }
            else
            {
                throw new ArgumentException($"Column '{oldColumnName}' does not exist in the DataTable.");
            }
        }

        /// <summary>
        /// Selects specific columns from a DataTable within a list of DataTables.
        /// </summary>
        /// <param name="dataTables">The list of DataTables.</param>
        /// <param name="tableName">The name of the DataTable to select from.</param>
        /// <param name="columns">The list of column names to select.</param>
        /// <returns>A new DataTable containing only the selected columns.</returns>
        /// <exception cref="ArgumentException">
        /// Thrown when the table with the specified name is not found in the list of DataTables,
        /// or when a column in the list of column names does not exist in the specified DataTable.
        /// </exception>
        public static DataTable SelectColumnsFromTable(List<DataTable> dataTables, string tableName, List<string> columns)
        {
            DataTable sourceTable = dataTables.FirstOrDefault(table => table.TableName.Equals(tableName, StringComparison.OrdinalIgnoreCase))!;

            if (sourceTable == null)
            {
                throw new ArgumentException($"Table '{tableName}' not found in the list of DataTables.");
            }
            
            DataTable selectedTable = new DataTable(tableName);

            //////foreach (string column in columns)
            //////{
            //////    if (sourceTable.Columns.Contains(column))
            //////    {

            //////        selectedTable.Columns.Add(column, sourceTable.Columns[column]!.DataType);

            //////    }
            //////}

            foreach (var column in columns.Where(c => sourceTable.Columns.Contains(c)))
            {
                selectedTable.Columns.Add(column, sourceTable.Columns[column]!.DataType);
            }



            // Filter rows where Age > 30
            DataRow[] filteredRows = sourceTable.Select($"class = '{tableName}'");

            foreach (DataRow row in filteredRows)
            {
                DataRow newRow = selectedTable.NewRow();
                ////foreach (string column in columns)
                ////{
                ////    if (sourceTable.Columns.Contains(column))
                ////    {
                ////        newRow[column] = row[column];
                ////    }
                ////}
                
                foreach (string column in columns.Where(c => sourceTable.Columns.Contains(c)))
                {
                    newRow[column] = row[column];
                }

                selectedTable.Rows.Add(newRow);
            }

            return selectedTable;
        }

       
        /// <summary>
        /// Filters out rows from a DataTable that are present in a list of objects.
        /// </summary>
        /// <typeparam name="T">The type of the objects in the list.</typeparam>
        /// <param name="dataTable">The source DataTable.</param>
        /// <param name="list">The list of objects to compare against.</param>
        /// <param name="columnName">The name of the column to use for comparison.</param>
        /// <returns>A new DataTable containing rows that are not in the list.</returns>
        /// <exception cref="ArgumentException">Thrown when the specified column does not exist in the DataTable or the list objects.</exception>
        public static DataTable FilterRowsNotInList<T>(DataTable dataTable, List<T> list, string columnName) where T : class, new()
        {
            DataTable filteredTable = dataTable.Clone();

            // Get the list of values from the specified column in the list of objects
            var listHashSet = new HashSet<object>(list.Select(obj =>
                obj.GetType().GetProperty(columnName)?.GetValue(obj))!);

            foreach (DataRow row in dataTable.Rows)
            {
                var rowValue = row[columnName];

                // If the row value is not in the listHashSet, add the row to the filtered table
                if (!listHashSet.Contains(rowValue))
                {
                    filteredTable.ImportRow(row);
                }
            }

            return filteredTable;
        }

    }
}
