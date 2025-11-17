using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Services.Manage
{
    public class LdModel
    {
        private readonly IConfiguration _configuration;
        public LdModel(IConfiguration configuration)
        {
            _configuration = configuration;

        }

        /// <summary>
		/// Gets the configuration data for the specified LD model.
		/// </summary>
		/// <param name="ldModelName">The name of the LD model.</param>
		/// <returns>A list of DataTables containing the configuration data.</returns>
		public async Task<List<DataTable>> GetConfigData(string ldModelName)
        {
            try
            {
                var keywordFileName = await GetInputKwdFilePath(ldModelName);
                var keywordFileNames = await GetKwdFilesList(keywordFileName);
                var ldModelConfigPath = GetLdModelConfigPath(ldModelName);
                var keywordFilesData = await ReadKwdFilesAsync(keywordFileNames, ldModelConfigPath);
                ////var sensorData = keywordFilesData.FirstOrDefault(x => x.TableName == "SENSOR");
                ////if (sensorData != null)
                ////{
                ////    sensorData = UpdateSensorTags(ldModelName, sensorData);
                ////}
                ////_logger.LogInformation("Configuration data fetched successfully for LD model {LdModelName}.", ldModelName);
                return keywordFilesData;
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return new List<DataTable>();
            }
        }

        /// <summary>
		/// Gets the input KWD file path.
		/// </summary>
		/// <param name="ldModelName">The name of the LD model.</param>
		/// <returns>The input KWD file path.</returns>
		public async Task<string> GetInputKwdFilePath(string ldModelName)
        {

            string inputKwdFilePath = string.Empty;

            string hotServer = _configuration["LDSystemServers"] ?? string.Empty;
            string ldSystemInstallationDrive = _configuration["LDSystemInstallationDrive"] ?? string.Empty;

            var pathParams = new List<string> { hotServer, ldSystemInstallationDrive, ldModelName };

            string inputKwdPathTemplate = _configuration["INPKWDPath"] ?? string.Empty;
            string inputKwdPath = string.Format(inputKwdPathTemplate, pathParams.ToArray());

            string inputKwdFileName = _configuration["INPKWDFileName"] ?? string.Empty;
            inputKwdFilePath = Path.Combine(inputKwdPath, inputKwdFileName);

            return await Task.FromResult(inputKwdFilePath);
        }

        /// <summary>
		/// Gets the list of KWD files from the specified keyword file.
		/// </summary>
		/// <param name="keywordFileName">The name of the keyword file.</param>
		/// <returns>A list of KWD file names.</returns>
		public static async Task<List<string>> GetKwdFilesList(string keywordFileName)
        {
            var fileNames = new List<string>();
            try
            {

                var lines = await File.ReadAllLinesAsync(keywordFileName);

                foreach (var line in lines)
                {
                    var trimmedLine = line.Trim();

                    if (trimmedLine.StartsWith("READKWD", StringComparison.OrdinalIgnoreCase))
                    {
                        var parts = trimmedLine.Split(' ');
                        var fileName = parts[parts.Length - 1];
                        fileNames.Add(fileName);
                    }
                }

                return fileNames;
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
                return fileNames;
            }
        }

        /// <summary>
		/// Gets the model config path.
		/// </summary>
		/// <param name="ldModelName">The name of the LD model.</param>
		/// <returns>The model config path.</returns>
		public string GetLdModelConfigPath(string ldModelName)
        {

            var ldModelConfigPath = string.Empty;
            var hotServer = _configuration["LDSystemServers"] ?? string.Empty;
            var ldSystemInstallationDrive = _configuration["LDSystemInstallationDrive"] ?? string.Empty;
            List<string> pathParams = new List<string> { hotServer, ldSystemInstallationDrive, ldModelName };
            string pathTemplate = _configuration["LDModelConfigPath"] ?? string.Empty;
            ldModelConfigPath = string.Format(pathTemplate, pathParams.ToArray());

            return ldModelConfigPath;
        }

        /// <summary>
		/// Reads KWD files asynchronously.
		/// </summary>
		/// <param name="keywordFileNames">The list of KWD file names.</param>
		/// <param name="ldModelConfigPath">The configuration path of the LD model.</param>
		/// <returns>A list of DataTables containing the KWD file data.</returns>
		public async Task<List<DataTable>> ReadKwdFilesAsync(List<string> keywordFileNames, string ldModelConfigPath)
        {

            var kwdTables = new List<DataTable>();

            foreach (var kwdFile in keywordFileNames)
            {
                try
                {
                    var kwdFileFullPath = Path.Combine(ldModelConfigPath, kwdFile);
                    var kwdTable = await ReadKwdFileAsync(kwdFileFullPath);
                    kwdTables.Add(kwdTable);
                }
                catch (Exception ex)
                {
                    Console.WriteLine(ex);
                }
            }

            return kwdTables;
        }

        /// <summary>
		/// Reads a KWD file asynchronously.
		/// </summary>
		/// <param name="kwdFileName">The name of the KWD file.</param>
		/// <returns>A DataTable containing the KWD file data.</returns>
		private async Task<DataTable> ReadKwdFileAsync(string kwdFileName)
        {


            var ldModelKwdFileLines = await SegregateKwdFileObjects(kwdFileName);

            var dataTable = new DataTable
            {
                TableName = Path.GetFileNameWithoutExtension(kwdFileName)
            };
            dataTable.Columns.Add("Class");

            const string patternClass = @"&(\w+)";
            var regexClass = new Regex(patternClass, RegexOptions.Compiled);
            const string patternNewLineMatch = @"\r?\n";
            var regexNewLine = new Regex(patternNewLineMatch, RegexOptions.Compiled);

            try
            {
                foreach (var lineRaw in ldModelKwdFileLines)
                {
                    var line = lineRaw.Trim();

                    if (string.IsNullOrWhiteSpace(line) || line.StartsWith("C", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    var match = regexClass.Match(line);

                    if (match.Success)
                    {
                        var className = match.Groups[1].Value;
                        var newRow = dataTable.NewRow();
                        newRow["Class"] = className;
                        dataTable.Rows.Add(newRow);

                        line = regexNewLine.Replace(line.Replace("&" + className, "").Trim(), " ");

                        var pairs = ExtractPropertiesValues(line);

                        foreach (var pair in pairs)
                        {
                            var propertyName = pair.Key;
                            var propertyValue = pair.Value;

                            if (!dataTable.Columns.Contains(propertyName))
                            {
                                dataTable.Columns.Add(propertyName);
                            }

                            var rowIndex = dataTable.Rows.Count - 1;

                            if (rowIndex >= 0 && rowIndex < dataTable.Rows.Count)
                            {
                                dataTable.Rows[rowIndex][propertyName] = propertyValue;
                            }

                        }
                    }
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }

            return dataTable;
        }

        /// <summary>
		/// Segregates the objects in the KWD file based on the start and end delimiters.
		/// </summary>
		/// <param name="kwdFileName">The name of the KWD file.</param>
		/// <returns>A list of strings representing the segregated objects in the KWD file.</returns>
		private static async Task<List<string>> SegregateKwdFileObjects(string kwdFileName)
        {

            var lines = await File.ReadAllLinesAsync(kwdFileName);
            var objects = new List<string>();

            bool insideObject = false;
            using (var currentObject = new StringWriter())
            {
                foreach (var line in lines)
                {
                    if (string.IsNullOrWhiteSpace(line) || line.StartsWith("C", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    if (line.TrimStart().StartsWith('&'))
                    {
                        if (insideObject)
                        {
                            objects.Add(currentObject.ToString());
                            currentObject.GetStringBuilder().Clear();
                        }

                        insideObject = true;
                    }

                   await currentObject.WriteLineAsync(line);

                    if (line.TrimEnd().EndsWith('/'))
                    {
                        objects.Add(currentObject.ToString());
                        currentObject.GetStringBuilder().Clear();
                        insideObject = false;
                    }
                }

                if (insideObject)
                {
                    objects.Add(currentObject.ToString());
                }
            }


            return objects;
        }

        /// <summary>
		/// Extracts property-value pairs from the input string.
		/// </summary>
		/// <param name="input">The input string containing property-value pairs.</param>
		/// <returns>A dictionary containing the extracted property-value pairs.</returns>
		private static Dictionary<string, string> ExtractPropertiesValues(string input)
        {
            ////_logger.LogInformation("Extracting property-value pairs from input string.");

            var propertyValuePairs = new Dictionary<string, string>();

            const string patternRemoveSpacesBeforeAfterEqualSign = @"\s*=\s*";
            input = Regex.Replace(input, patternRemoveSpacesBeforeAfterEqualSign, "=");

            var splitInput = input.Split('=');

            int count = 1;
            string property = string.Empty;

            foreach (var segment in splitInput)
            {
                if (count == 1)
                {
                    property = CleanString(segment);
                }
                else if (count == splitInput.Length)
                {
                    var value = CleanString(segment.TrimEnd(','));
                    value = ReplaceSpacesBetweenCommaandChar(value);
                    // Assuming propertyValuePairs is a Dictionary<string, object>
                    if (propertyValuePairs.ContainsKey(property))
                    {
                        // If the property exists, update its value
                        propertyValuePairs[property] = value;
                    }
                    else
                    {
                        // If the property does not exist, add it
                        propertyValuePairs.Add(property, value);
                    }
                }
                else
                {
                    var intermediateString = ProcessIntermediateString(segment);

                    var splitIntermediateStrings = intermediateString.Split('\n', StringSplitOptions.RemoveEmptyEntries);

                    var intermediateProperty = splitIntermediateStrings[splitIntermediateStrings.Length - 1];
                    var intermediateValue = intermediateString.Replace(intermediateProperty, string.Empty).Trim().TrimEnd(',').Replace("'", "").Replace("/", "");

                    intermediateValue = ReplaceSpacesBetweenCommaandChar(intermediateValue);

                    // Assuming propertyValuePairs is a Dictionary<string, object>
                    if (propertyValuePairs.ContainsKey(property))
                    {
                        // If the property exists, update its value
                        propertyValuePairs[property] = intermediateValue;
                    }
                    else
                    {
                        // If the property does not exist, add it
                        propertyValuePairs.Add(property, intermediateValue);
                    }

                    property = intermediateProperty;
                }

                count++;
            }

            ////_logger.LogInformation("Property-value pairs extracted successfully.");
            return propertyValuePairs;
        }

        /// <summary>
		/// Cleans the input string by removing single quotes, double quotes, and slashes.
		/// </summary>
		/// <param name="input">The input string to clean.</param>
		/// <returns>The cleaned string.</returns>
		private static string CleanString(string input)
        {
            return input.Trim().Replace("'", "").Replace("\"", "").Replace("/", "");
        }
        /// <summary>
		/// Replaces spaces between commas and the next character.
		/// </summary>
		/// <param name="input">The input string.</param>
		/// <returns>The processed string.</returns>
		private static string ReplaceSpacesBetweenCommaandChar(string input)
        {
            // Replace spaces between commas and next characters
            return Regex.Replace(input, @"\s*,\s*", ",");
        }

        /// <summary>
		/// Processes the intermediate string to handle quotes and spaces.
		/// </summary>
		/// <param name="input">The intermediate string to process.</param>
		/// <returns>The processed intermediate string.</returns>
		private static string ProcessIntermediateString(string input)
        {
            var charArray = input.ToCharArray();
            bool singleQuoteStart = false;

            for (int i = 0; i < charArray.Length; i++)
            {
                if (charArray[i] == '\'' || charArray[i] == '\"')
                {
                    singleQuoteStart = !singleQuoteStart;
                }

                if (!singleQuoteStart && (charArray[i] == ' ' || charArray[i] == '\t'))
                {
                    charArray[i] = '\n';
                }
            }

            return new string(charArray);
        }

    }
}
