using Parquet;
using Parquet.Data;
using Parquet.Schema;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;


namespace Services.AnalysisAlgorithms
{
    public class CsvToParquet
    {
        public CsvToParquet() { }


        ////public void ConvertToParquet(string csvPath, string parquetPath)
        ////{
        ////    try
        ////    {
        ////        // ----- READ CSV (sync) -----
        ////        string[] lines = File.ReadAllLines(csvPath);
        ////        if (lines.Length < 2)
        ////        {
        ////            Console.WriteLine("CSV has no data rows.");
        ////            return;
        ////        }

        ////        string[] headers = lines[0].Split(',');

        ////        // ----- BUILD SCHEMA (all string columns for simplicity) -----
        ////        var fields = new DataField<string>[headers.Length];
        ////        for (int i = 0; i < headers.Length; i++)
        ////        {
        ////            fields[i] = new DataField<string>(headers[i]);
        ////        }

        ////        var schema = new ParquetSchema(fields);

        ////        // ----- COLLECT COLUMN DATA -----
        ////        var columnValues = new List<string>[headers.Length];
        ////        for (int i = 0; i < headers.Length; i++)
        ////        {
        ////            columnValues[i] = new List<string>();
        ////        }

        ////        for (int row = 1; row < lines.Length; row++)
        ////        {
        ////            if (string.IsNullOrWhiteSpace(lines[row])) continue;

        ////            string[] parts = lines[row].Split(',');

        ////            for (int col = 0; col < headers.Length; col++)
        ////            {
        ////                string value = col < parts.Length ? parts[col] : null;
        ////                columnValues[col].Add(value);
        ////            }
        ////        }

        ////        // ----- WRITE PARQUET (sync wrapper over async) -----
        ////        using (Stream fileStream = File.Create(parquetPath))
        ////        {
        ////            // Create writer synchronously by blocking on async call
        ////            ParquetWriter writer = ParquetWriter
        ////                .CreateAsync(schema, fileStream)
        ////                .GetAwaiter()
        ////                .GetResult();

        ////            using (writer)
        ////            {
        ////                writer.CompressionMethod = CompressionMethod.Snappy; // optional

        ////                using (ParquetRowGroupWriter group = writer.CreateRowGroup())
        ////                {
        ////                    for (int col = 0; col < headers.Length; col++)
        ////                    {
        ////                        string[] data = columnValues[col].ToArray();
        ////                        var dataColumn = new DataColumn(fields[col], data);

        ////                        // Block on async write so your code stays synchronous
        ////                        group.WriteColumnAsync(dataColumn)
        ////                             .GetAwaiter()
        ////                             .GetResult();
        ////                    }
        ////                }
        ////            }
        ////        }
        ////    }
        ////    catch(Exception ex)
        ////    {
        ////        Console.WriteLine(ex.Message);
        ////    }

        ////}

        public async Task CsvToParquetAsync(string csvPath, string parquetPath)
        {
            try
            {
                // Read all lines from CSV
                string[] lines = await File.ReadAllLinesAsync(csvPath);
                if (lines.Length < 2)
                {
                    Console.WriteLine("CSV has no data rows.");
                    return;
                }

                // --- HEADER ---
                string[] headers = lines[0].Split(',');

                // Create schema: all columns as string for simplicity
                var fields = new DataField<string>[headers.Length];
                for (int i = 0; i < headers.Length; i++)
                {
                    fields[i] = new DataField<string>(headers[i]);
                }

                var schema = new ParquetSchema(fields);

                // --- DATA BUFFERS (column-oriented) ---
                var columnValues = new List<string>[headers.Length];
                for (int i = 0; i < headers.Length; i++)
                {
                    columnValues[i] = new List<string>();
                }

                // Fill column data from CSV rows
                for (int row = 1; row < lines.Length; row++)
                {
                    if (string.IsNullOrWhiteSpace(lines[row])) continue;

                    string[] parts = lines[row].Split(',');

                    for (int col = 0; col < headers.Length; col++)
                    {
                        string value = col < parts.Length ? parts[col] : null;
                        columnValues[col].Add(value);
                    }
                }

                // --- WRITE PARQUET (v5 API) ---
                await using Stream fileStream = File.Create(parquetPath);
                await using (ParquetWriter writer = await ParquetWriter.CreateAsync(schema, fileStream))
                {
                    writer.CompressionMethod = CompressionMethod.Snappy; // optional

                    using (ParquetRowGroupWriter group = writer.CreateRowGroup())
                    {
                        for (int col = 0; col < headers.Length; col++)
                        {
                            string[] data = columnValues[col].ToArray();
                            var dataColumn = new DataColumn(fields[col], data);

                            await group.WriteColumnAsync(dataColumn);
                        }
                    }
                }
            }
            catch(Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
            

        }


    }
}
