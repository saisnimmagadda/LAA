using Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.Manage.NewDataExtractor
{
    
    
    public class BatFileCreator
    {
        private readonly IConfiguration _configuration;
        //// private readonly ILogger<LdTrendsBatchFileManager> _logger;
        public BatFileCreator(IConfiguration configuration)
        {
            _configuration= configuration;
        }

        public static (DateTime, DateTime) GetStartTime(DateTime startTime, string avgPeriod, string historicalFrequency, int persistance, int cyles)
        {
            DateTime secondCycleStartTime = startTime;
            DateTime dataStartTime = startTime;
            string[] avgPeriodParts = avgPeriod.Split(' ');
            int avgPeriodValue = int.Parse(avgPeriodParts[0]);
            string avgPeriodUnit = avgPeriodParts[1].ToLower();

            if (avgPeriodUnit == "sec") secondCycleStartTime = startTime.AddSeconds(-avgPeriodValue * cyles);
            else if (avgPeriodUnit == "min") secondCycleStartTime = startTime.AddMinutes(-avgPeriodValue * cyles);
            else if (avgPeriodUnit == "hour") secondCycleStartTime = startTime.AddHours(-avgPeriodValue * cyles);

            string[] historicalParts = historicalFrequency.Split(" ");
            int histFreqValue = int.Parse(historicalParts[0]);
            string histFreqUnit = historicalParts[1].ToLower();
            if (histFreqUnit == "sec") secondCycleStartTime = secondCycleStartTime.AddSeconds(-histFreqValue * persistance * cyles);
            else if (histFreqUnit == "min") secondCycleStartTime = secondCycleStartTime.AddMinutes(-histFreqValue * persistance * cyles);
            else if (histFreqUnit == "hour") secondCycleStartTime = secondCycleStartTime.AddHours(-histFreqValue * persistance * cyles);
            if (avgPeriodUnit != "hour" || (avgPeriodUnit == "hour" && avgPeriodValue == 1))
            {
                dataStartTime = dataStartTime.AddHours(-3);
                return (dataStartTime, secondCycleStartTime);
            }

            return (secondCycleStartTime, secondCycleStartTime);
        }



        /// <summary>
        /// Creates the trends batch file for the specified configuration and date range.
        /// </summary>
        public async Task<(List<string>,List<string>, DateTime)> CreateTrendsBatchFile(List<DataTable> configData, string configName, DateTime StartDate, string EndDate, string vbs, string avgPeriod, string historicalFrequency, int persistance, string trendsType)
        {
            try
            {
                ///string ldSystemHotServer = _configuration["LDSystemServers"] ?? string.Empty;
                /// string ldSystemInitialLocationDrive = _configuration["LDSystemInstallationDrive"] ?? string.Empty;

                /// List<string> PathParams = new List<string> { ldSystemHotServer, ldSystemInitialLocationDrive, configName };

                ///  string ldModelConfigPathTemplate = _configuration["LDModelConfigPath"] ?? string.Empty;
                ///  string ldSystemModelConfigPathOnHOTServer = string.Format(ldModelConfigPathTemplate, PathParams.ToArray());


                string ldInsightsApplicationServer = _configuration["LDSystemServers"] ?? string.Empty;
                string ldInsightsInstallationDrive = _configuration["LDSystemInstallationDrive"] ?? string.Empty;

                ////string ldSystemTrendExtractorProgramPath = _configuration["LDSystemTrendExtractorProgramPath"] ?? string.Empty;

                ////string TEDrive = Path.GetPathRoot(ldSystemTrendExtractorProgramPath)?.TrimEnd('\\')!;
                ////ldSystemTrendExtractorProgramPath = ldSystemTrendExtractorProgramPath.Replace(TEDrive, $@"\\{ldSystemHotServer}\{TEDrive.TrimEnd(':')}$");


                ////string ldSystemRootPathHOTServer = _configuration["LDSystemServers"] ?? string.Empty;

                string safeDate = StartDate.ToString("yyyy-MM-dd_HH-mm-ss");
                List<string> PathParamsApplicationServer = new List<string> { ldInsightsApplicationServer, ldInsightsInstallationDrive, configName + "_" + vbs + "_" + avgPeriod + "_" + safeDate };
                ///List<string> PathParamsApplicationServer = new List<string> { ldInsightsApplicationServer, ldInsightsInstallationDrive,  safeDate };
                var trendsExtractorOutputPath = await GetTrendOutputFilesDirPath(configName, PathParamsApplicationServer);
                var trendsBatchFile = GetTrendsBatchFile(configName, PathParamsApplicationServer, trendsType);


                string dataCycles = _configuration["DataCycles"] ?? "1";
                (StartDate, DateTime secondCycleStartTime) = GetStartTime(StartDate, avgPeriod, historicalFrequency, persistance, int.Parse(dataCycles));
                (var trendCsvFiles, var batFiles) = await CreateTrendBatchFileContent(configData, trendsExtractorOutputPath, StartDate.ToString(), EndDate, configName, trendsBatchFile, vbs, avgPeriod, trendsType);
               //// trendCsvFiles.Add(trendsBatchFile);
                return (trendCsvFiles, batFiles, secondCycleStartTime);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }


            return (new List<string>(), new List<string>(), StartDate);
        }

        /// <summary>
		/// Gets the trends batch file path.
		/// </summary>
		/// <param name="configName">The configuration name.</param>
		/// <param name="PathParams">The path parameters.</param>
		/// <returns>The trends batch file path.</returns>
		public async Task<string> GetTrendOutputFilesDirPath(string configName, List<string> PathParams)
        {
            ///_logger.LogInformation($"Getting trends batch file path for configuration {configName}.");
            string TrendOutputFilesPath = _configuration["LDSystemTrendOutputFilesPath"]!;
            TrendOutputFilesPath = string.Format(TrendOutputFilesPath, PathParams.ToArray());
            Directory.CreateDirectory(Path.GetDirectoryName(TrendOutputFilesPath)!);
            ///_logger.LogInformation($"Trends batch file path for configuration {configName} is {TrendOutputFilesPath}.");
            return await Task.Run(() => TrendOutputFilesPath);
        }

        public string GetTrendsBatchFile(string configName, List<string> PathParams, string trendsType)
        {

            string trendGenerationBatFileName = _configuration["LDSystemTrendBatchFilesPath"]!;
            trendGenerationBatFileName = string.Format(trendGenerationBatFileName, PathParams.ToArray());
            Directory.CreateDirectory(Path.GetDirectoryName(trendGenerationBatFileName)!);
            ///if (trendsType == "BasicParameters")
            ///{
            ///    trendGenerationBatFileName = trendGenerationBatFileName + "basic_parameters" + ".bat";

            ///}
            //else
            ///{
            ///    trendGenerationBatFileName = trendGenerationBatFileName + "instruments" + ".bat";
            ///}

            if (trendsType == "Both")
            {
                trendGenerationBatFileName = trendGenerationBatFileName + "trends" + ".bat";
            }

            return trendGenerationBatFileName;
        }

        /// <summary>
        /// Creates the trend batch file with the specified parameters.
        /// </summary>
        public async Task<(List<string>, List<string>)> CreateTrendBatchFileContent(List<DataTable> configData, string filePath, string StartDate, string EndDate, string configName, string trendsBatchFile, string vbs, string avgPeriod, string trendsType)
        {


            var trendParmsList = BuildTrendParam(configData, vbs, avgPeriod, trendsType);

            /////var (commands, trenCsvFiles) = BuildTeCommand(filePath, StartDate, EndDate, configName, trendParmsList);
            (var trenCsvFiles, var batFiles)=BuildTrendBatchFile(trendsBatchFile,  configName, filePath, StartDate, EndDate, trendParmsList);
            ///_logger.LogInformation($"Trend batch file for configuration {configName} created successfully.");
            return await Task.Run(() => (trenCsvFiles, batFiles));
        }


        public (List<string>, List<string>) BuildTrendBatchFile(
            string batFilePath,
            
            string config,
            string outputFilePath,
            string startDate,
            string endDate,
            List<string> trendsList)
        {
            List<string> batFiles= new List<string>();
            List<string> csvFiles= new List<string>();
            try
            {

                string[] paramsList = new string[] { _configuration["LDSystemServers"]!, _configuration["LDSystemInstallationDrive"]! };
                string teExePath = _configuration["LDSystemTrendExtractoPathD"]!;
                string rootPath = string.Format(_configuration["LDSystemRootPathHOTServerD"]!, paramsList);

                if (trendsList == null || trendsList.Count == 0)
                    throw new ArgumentException("Trend list cannot be empty.");

                Directory.CreateDirectory(Path.GetDirectoryName(batFilePath)!);

                string teExeFile = Path.Combine(teExePath, "TrendExtractor.exe");
                string baseFileName = Path.GetFileNameWithoutExtension(batFilePath);
                string baseDirectory = Path.GetDirectoryName(batFilePath)!;
                string fileExt = Path.GetExtension(batFilePath);
                if (string.IsNullOrWhiteSpace(fileExt)) fileExt = ".bat";

                // Increment endDate by one day
                ////endDate = DateTime.Parse(endDate).AddDays(1).ToShortDateString();

                const int MAX_CMD_LENGTH = 7500; // Conservative limit for cmd.exe
                int fileIndex = 1;
                int trendIndex = 0;

                while (trendIndex < trendsList.Count)
                {
                    string newBatFile = Path.Combine(baseDirectory, $"{baseFileName}_{fileIndex}{fileExt}");
                    string outputFile = Path.Combine(outputFilePath, $"{config}_{fileIndex}.csv");

                    batFiles.Add(newBatFile);
                    csvFiles.Add(outputFile);

                    ////int localStart = trendIndex;
                    int charCount = 0;
                    List<string> currentBatch = new();

                    // Collect trends until character limit is reached
                    while (trendIndex < trendsList.Count)
                    {
                        string trend = trendsList[trendIndex];
                        int projectedLength = charCount + trend.Length + 2; // +2 for comma and space

                        if (projectedLength > MAX_CMD_LENGTH && currentBatch.Count > 0)
                            break;

                        currentBatch.Add(trend);
                        charCount = projectedLength;
                        trendIndex++;
                    }

                    using (StreamWriter writer = new StreamWriter(newBatFile, false))
                    {
                        writer.WriteLine("@echo off");
                        writer.WriteLine("setlocal enabledelayedexpansion");
                        writer.WriteLine("echo ============================================================");
                        writer.WriteLine($"echo TrendExtractor Command Generation Started at %time% (Part {fileIndex})");
                        writer.WriteLine("echo ============================================================");
                        writer.WriteLine();

                        string indent = "    ";
                        string trendsCombined = string.Join(", ", currentBatch);
                        // Wrap the whole list in quotes
                        string trendsArgument = $"\"{trendsCombined}\"";

                        writer.WriteLine($"{indent}echo Running TrendExtractor for {currentBatch.Count} trends...");
                        writer.WriteLine();

                        writer.WriteLine($"{indent}\"{teExeFile}\" " +
                                         $"-RootPath \"{rootPath}\" " +
                                         $"-system PLDS " +
                                         $"-mergetimes no " +
                                         $"-config {config} " +
                                         $"-file \"{outputFile}\" " +
                                         $"-separator comma " +
                                         $"-maxlines 2147483647 " +
                                         $"-local " +
                                         $"-start {startDate} " +
                                         $"-end {endDate} " +
                                         $"-trend {trendsArgument}");
                        writer.WriteLine();
                        writer.WriteLine("echo ============================================================");
                        writer.WriteLine($"echo Part {fileIndex} execution completed.");
                        writer.WriteLine("endlocal");
                    }


                    fileIndex++;
                }

            }
            catch (Exception ex)
            {
               //// _logger.LogError(ex, "Error creating trend batch files.");
            }
            return (csvFiles, batFiles);
        }

        private List<string> BuildTrendParam(List<DataTable> configData, string vbs, string avgPeriod, string trendsType)
        {


            var trendParamsList = new List<string>();

            string drive = _configuration["LDSystemInstallationDrive"]!;
            string cpmFile = _configuration["CPMAllDataJsonPath"]!;
            string formattedFile = String.Format(cpmFile, drive);

            var cpmAllData = ReadAllJson<CpmData>(formattedFile ?? string.Empty);
            var sensorData = DataTableHelper.SelectColumnsFromTable(configData, "SENSOR", new List<string> { "NAME", "scada_tag", "device", "NODE", "TYPE" });

            var pipesData = DataTableHelper.SelectColumnsFromTable(configData, "LEG", new List<string> { "name" });




            foreach (var cpmData in cpmAllData)
            {
                if (cpmData == null || cpmData.cpm_variable_class == null) continue;
                string cpmVariableClass = cpmData.cpm_variable_class;
                ////int cpmVariableClassId = cpmData.cpm_variable_class_id;
                if (trendsType != "Both") continue;
                var variables = cpmData.Variables;

                for (int i = 0; i < variables.Count; i++)
                {
                    var variable = variables[i];
                    if (variable.formula == null) continue;
                    string formula = variable.formula;
                    string qualityFormula = "";

                    if (cpmVariableClass == "LeakDetectionPeriod" &&(variable.id ==7 ||variable.id==8 || variable.id==9 || variable.id==10))
                    {
                        string strVBSName = vbs;
                        string strVBSAveragingPeriodName = avgPeriod;
                        string strTrendParam = formula;
                        strTrendParam = string.Format(strTrendParam, strVBSName, strVBSAveragingPeriodName);
                        trendParamsList.Add(strTrendParam);

                    }
                    else if (cpmVariableClass == "Instrument")
                    {
                        qualityFormula = formula.Replace("Value", "Quality");
                        foreach (DataRow rowSensor in sensorData.Rows)
                        {
                            string? type = rowSensor["Type"].ToString();
                            if (type == "1001" || type == "1002") continue;
                            string strTrendParam = formula;
                            string strTrendQualityParam = qualityFormula;
                            string strSensorName = rowSensor["NAME"].ToString()!;
                            strTrendParam = string.Format(strTrendParam, strSensorName);
                            strTrendQualityParam = string.Format(strTrendQualityParam, strSensorName);
                            trendParamsList.Add(strTrendParam);
                            trendParamsList.Add(strTrendQualityParam);
                        }
                    }
                    ////else if (cpmVariableClass=="Pipe")
                    ////{

                    ////    foreach (DataRow rowPipe in pipesData.Rows)
                    ////    {
                    ////        string strTrendParam = formula;
                    ////        string strPipeName = rowPipe["NAME"].ToString()!;
                    ////        strTrendParam = string.Format(strTrendParam, strPipeName);
                    ////        trendParamsList.Add(strTrendParam);
                    ////    }
                    ////}

                }
            }

            return trendParamsList;
        }
        public static List<T> ReadAllJson<T>(string filePath) where T : new()
        {
            // Read the JSON file
            string json = File.ReadAllText(filePath);

            // Deserialize JSON into a list of objects
            return JsonConvert.DeserializeObject<List<T>>(json)!;
        }

        /// <summary>
        /// Builds the trend extractor command.
        /// </summary>
        private (List<string>, List<string>) BuildTeCommand(string TrendOutputFilesPath, string StartDate, string EndDate, string configName, List<string> trendParams)
        {
            var teCommands = new List<string>();
            var trendOutputCsvFileNamesList = new List<string>();
            foreach (string trendParam in trendParams)
            {
                string teCommand = string.Empty;

                string CPMVariableClass = GetCpmVariableClass(trendParam);
                string ObjectName = GetCpmObjectName(trendParam);
                //if (!ObjectName.Contains(configName))
                ////{
                ///    continue;
                ///}
                string CPMVariableName = GetCPMVariableName(trendParam);
                if (CPMVariableName != "Value" && CPMVariableName != "Quality" && CPMVariableName != "FlowBalance-VOL" && CPMVariableName != "PackingRate-VOL" && CPMVariableName != "VolumeBalance-VOL" && CPMVariableName != "TotalThreshold-VOL")
                {
                    continue;
                }
                string OutputTrendCSV = GetOutputTrendCsvFileName(TrendOutputFilesPath, configName, CPMVariableClass, ObjectName, CPMVariableName);

                ////string OutputTrendCSV = GetOutputTrendCsvFileName(@"D:\LeakAlarmsTrends\LeakAlarmsDataExtractor\TrendExtractorOutputs\NORTH_LAA_PRE_VBS_5 Min_2025-09-03_07-58-23\", configName, CPMVariableClass, ObjectName, CPMVariableName);
                trendOutputCsvFileNamesList.Add(OutputTrendCSV);

                ///OutputTrendCSVFileNamesList.Add(OutputTrendCSV);

                string[] paramsList = new string[] { _configuration["LDSystemServers"]!, _configuration["LDSystemInstallationDrive"]! };
                string LDSystemTrendExtractoPathD = _configuration["LDSystemTrendExtractoPathD"]!;
                string LDSystemRootPathHOTServerD = string.Format(_configuration["LDSystemRootPathHOTServerD"]!, paramsList);

                StringBuilder teCommandBuilder = new StringBuilder();
                teCommandBuilder = teCommandBuilder.Append("\"" + LDSystemTrendExtractoPathD + @"\TrendExtractor.exe" + "\"");
                teCommandBuilder = teCommandBuilder.Append(" -RootPath " + "\"" + LDSystemRootPathHOTServerD + "\"" + " ");
                teCommandBuilder = teCommandBuilder.Append("-system " + "PLDS" + " ");
                teCommandBuilder = teCommandBuilder.Append("-mergetimes " + "no" + " ");
                teCommandBuilder = teCommandBuilder.Append("-config " + configName + " ");
                teCommandBuilder = teCommandBuilder.Append("-file " + "\"" + OutputTrendCSV + "\"" + " ");
                teCommandBuilder = teCommandBuilder.Append("-separator comma" + " ");
                teCommandBuilder = teCommandBuilder.Append("-maxlines 2147483647" + " ");
                teCommandBuilder = teCommandBuilder.Append("-local ");
                teCommandBuilder = teCommandBuilder.Append("-start " + StartDate + " ");
                teCommandBuilder = teCommandBuilder.Append("-end " + EndDate + " ");
                teCommandBuilder = teCommandBuilder.Append("-trend ");
                teCommandBuilder = teCommandBuilder.Append("\"" + trendParam + "\"");

                teCommand = teCommandBuilder.ToString().Trim();

                teCommands.Add(teCommand);
            }
            return (teCommands, trendOutputCsvFileNamesList);
        }

        /// <summary>
        /// Gets the CPM variable class from the trend parameter.
        /// </summary>
        /// <param name="trendParam">The trend parameter.</param>
        /// <returns>The CPM variable class.</returns>
        private static string GetCpmVariableClass(string trendParam)
        {
            string[] trendParamSplit = trendParam.Split(':');
            return trendParamSplit[0].Split('.')[1];
        }

        /// <summary>
        /// Gets the CPM object name from the trend parameter.
        /// </summary>
        /// <param name="trendParam">The trend parameter.</param>
        /// <returns>The CPM object name.</returns>
        private static string GetCpmObjectName(string trendParam)
        {
            string[] trendParamSplit = trendParam.Split(':');
            return trendParamSplit[1];
        }

        /// <summary>
        /// Gets the CPM variable name from the trend parameter.
        /// </summary>
        /// <param name="trendParam">The trend parameter.</param>
        /// <returns>The CPM variable name.</returns>
        private static string GetCPMVariableName(string trendParam)
        {
            string[] trendParamSplit = trendParam.Split(':');
            return trendParamSplit[2].Split('.')[1];
        }


        /// <summary>
        /// Gets the output trend CSV file name.
        /// </summary>
        /// <param name="ldSystemTrendOutputFilesPath">The LD system trend output files path.</param>
        /// <param name="ldModelName">The LD model name.</param>
        /// <param name="cpmVariableClass">The CPM variable class.</param>
        /// <param name="objectName">The object name.</param>
        /// <param name="cpmVariableName">The CPM variable name.</param>
        /// <returns>The output trend CSV file name.</returns>
        private static string GetOutputTrendCsvFileName(string LDSystemTrendOutputFilesPath, string LDModelName, string CPMVariableClass, string ObjectName, string CPMVariableName)
        {
            string OutputTrendCSVFileName = string.Empty;

            OutputTrendCSVFileName = LDModelName + "^" + CPMVariableClass + "^" + ObjectName + "^" + CPMVariableName + ".csv";

            return Path.Combine(LDSystemTrendOutputFilesPath, OutputTrendCSVFileName);
        }

    }
}
