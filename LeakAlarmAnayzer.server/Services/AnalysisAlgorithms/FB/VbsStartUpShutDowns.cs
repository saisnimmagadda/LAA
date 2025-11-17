using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class VbsStartUpShutDowns
    {
        public VbsStartUpShutDowns() 
        { 
        
        }

        public (List<DateTime>, List<DateTime>) GetVBSStartUpsAndShutDowns(Dictionary<DateTime, int> n_connected)
        {
            List<DateTime> startUps = new List<DateTime>(); 
            List<DateTime> shutDowns= new List<DateTime>();
            try
            {
                var sorted_connections = n_connected;

                bool isInShutdownPeriod = false;
                bool isInStartupPeriod = false;
                bool shutdownRecorded = false;
                bool startupRecorded = false;

                DateTime shutdownStartTime = DateTime.MinValue;
                DateTime startupStartTime = DateTime.MinValue;

                int prev = 0;
                ////bool isFirstValue = true;
                foreach (var connection in sorted_connections)
                {
                    DateTime currentTime = connection.Key;
                    int count = connection.Value;

                    if (count == 0)
                    {
                        // We have a zero connection count
                        if (!isInShutdownPeriod)
                        {
                            // Start tracking shutdown period
                            isInShutdownPeriod = true;
                            shutdownStartTime = currentTime;
                            shutdownRecorded = false;
                        }

                        // Check if 5 minutes have passed since shutdown start
                        TimeSpan shutdownDuration = currentTime - shutdownStartTime;
                        if (!shutdownRecorded && shutdownDuration.TotalMinutes >= 5)
                        {
                            // We have a shutdown event - record the start time of this series
                            shutDowns.Add(shutdownStartTime);
                            shutdownRecorded = true;
                        }

                        // Reset startup tracking when we get zeros
                        if (isInStartupPeriod)
                        {
                            isInStartupPeriod = false;
                            startupRecorded = false;
                        }
                    }
                    else
                    {
                        // We have a non-zero connection count
                        if (isInShutdownPeriod)
                        {
                            // We were in a shutdown period, now we have connections
                            // Check if we had at least 5 minutes of zeros before this
                            TimeSpan shutdownDuration = currentTime - shutdownStartTime;
                            if (shutdownDuration.TotalMinutes >= 5 && prev == 0)
                            {
                                // Start tracking startup period
                                isInStartupPeriod = true;
                                startupStartTime = currentTime;
                                startupRecorded = false;
                            }

                            // Reset shutdown tracking
                            isInShutdownPeriod = false;
                            shutdownRecorded = false;
                        }

                        if (isInStartupPeriod)
                        {
                            // Check if 2 minutes have passed since startup start
                            TimeSpan startupDuration = currentTime - startupStartTime;
                            if (!startupRecorded && startupDuration.TotalMinutes >= 2)
                            {
                                // We have a startup event - record the start time of this series
                                startUps.Add(startupStartTime);
                                startupRecorded = true;
                            }
                        }
                    }
                    prev = count;

                }

                // Handle edge cases at the end of the data
                if (isInShutdownPeriod && !shutdownRecorded)
                {
                    TimeSpan shutdownDuration = sorted_connections.Last().Key - shutdownStartTime;
                    if (shutdownDuration.TotalMinutes >= 5)
                    {
                        shutDowns.Add(shutdownStartTime);
                    }
                }

                if (isInStartupPeriod && !startupRecorded)
                {
                    TimeSpan startupDuration = sorted_connections.Last().Key - startupStartTime;
                    if (startupDuration.TotalMinutes >= 2)
                    {
                        startUps.Add(startupStartTime);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return (startUps, shutDowns);
        }
    }
}
