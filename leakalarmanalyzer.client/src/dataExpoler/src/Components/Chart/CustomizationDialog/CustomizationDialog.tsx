"use client"

import type React from "react"
import { useState, type ChangeEvent } from "react"
import {
  Dialog,
  DialogTitle,
  DialogActions,
  Box,
  Typography,
  TextField,
  FormControlLabel,
  Checkbox,
  Radio,
  RadioGroup,
  FormControl,
  FormLabel,
  Select,
  MenuItem,
  Button,
  IconButton,
  Paper,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemIcon,
  createTheme,
  ThemeProvider,
} from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import SettingsIcon from "@mui/icons-material/Settings"
import FontDownloadIcon from "@mui/icons-material/FontDownload"
import PaletteIcon from "@mui/icons-material/Palette"
import StyleIcon from "@mui/icons-material/Style"
import ShowChartIcon from "@mui/icons-material/ShowChart"
import { styled } from "@mui/material/styles"

interface CustomizationSettings {
  mainTitle?: string
  subTitle?: string
  viewingStyle?: "color" | "monochrome"
  gridLines?: "both" | "y" | "x" | "none"
  fontStyle?: "small" | "medium" | "large"
  fontFamily?: string
  fontSize?: number
  enableMarkers?: boolean
  lineWidth?: number
  showRangeSlider?: boolean
  deskForeground?: string
  graphForeground?: string
  graphBackground?: string
  deskForegroundGradient?: { start: string; end: string }
  graphForegroundGradient?: { start: string; end: string }
  graphBackgroundGradient?: { start: string; end: string }
  deskForegroundMode?: "solid" | "gradient"
  graphForegroundMode?: "solid" | "gradient"
  graphBackgroundMode?: "solid" | "gradient"
  quickStyle?: "light" | "medium" | "dark"
  quickStyleOption?: "inset" | "line" | "noBorder"
  plotStyles?: { [traceName: string]: string }
  lineTypes?: { [traceName: string]: string }
  pointTypes?: { [traceName: string]: string }
  isBold?: boolean
  isItalic?: boolean
  isUnderline?: boolean
  [key: string]: any
}

interface CustomizationDialogProps {
  isOpen: boolean
  onClose: () => void
  settings: CustomizationSettings
  onApply: (updatedSettings: CustomizationSettings) => void
  traces: { name?: string }[]
}

type ActiveTab = "general" | "font" | "color" | "styles" | "plot"

const lineTypes: Array<{ value: string; label: string }> = [
  { value: "solid", label: "Solid" },
  { value: "dot", label: "Dotted" },
  { value: "dash", label: "Dashed" },
  { value: "longdash", label: "Long Dash" },
  { value: "dashdot", label: "Dash-Dot" },
]

const pointTypes: Array<{ value: string; label: string }> = [
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
  { value: "diamond", label: "Diamond" },
  { value: "triangle-up", label: "Triangle" },
  { value: "star", label: "Star" },
]

const LineTypeSymbol: React.FC<{ type: string }> = ({ type }) => {
  let dashArray: string
  switch (type) {
    case "dot":
      dashArray = "1, 3"
      break
    case "dash":
      dashArray = "6, 3"
      break
    case "longdash":
      dashArray = "10, 3"
      break
    case "dashdot":
      dashArray = "6, 3, 1, 3"
      break
    case "solid":
    default:
      dashArray = ""
  }
  return (
    <svg width="40" height="10">
      <line x1="0" y1="5" x2="40" y2="5" stroke="black" strokeWidth="2" strokeDasharray={dashArray} />
    </svg>
  )
}

const PointTypeSymbol: React.FC<{ type: string }> = ({ type }) => {
  let shape
  switch (type) {
    case "circle":
      shape = <circle cx="5" cy="5" r="4" fill="black" />
      break
    case "square":
      shape = <rect x="1" y="1" width="8" height="8" fill="black" />
      break
    case "diamond":
      shape = <polygon points="5,0 10,5 5,10 0,5" fill="black" />
      break
    case "triangle-up":
      shape = <polygon points="0,10 5,0 10,10" fill="black" />
      break
    case "star":
      shape = <polygon points="5,0 6,4 10,4 7,6 8,10 5,8 2,10 3,6 0,4 4,4" fill="black" />
      break
    default:
      shape = <circle cx="5" cy="5" r="4" fill="black" />
  }
  return (
    <svg width="10" height="10">
      {shape}
    </svg>
  )
}

const StyledDialog = styled(Dialog)(({ theme }) => ({
  "& .MuiDialog-paper": {
    borderRadius: "8px",
    boxShadow: theme.shadows[10],
    width: "800px",
    maxWidth: "90vw",
    height: "600px",
    maxHeight: "80vh",
    display: "flex",
    flexDirection: "column",
  },
}))

const SidebarContainer = styled(Box)(({ theme }) => ({
  width: "200px",
  borderRight: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  display: "flex",
  flexDirection: "column",
}))

const ContentContainer = styled(Box)(({ theme }) => ({
  flex: 1,
  padding: theme.spacing(3),
  overflowY: "auto",
  "&::-webkit-scrollbar": {
    width: "8px",
  },
  "&::-webkit-scrollbar-track": {
    backgroundColor: "#f5f5f5",
    borderRadius: "4px",
  },
  "&::-webkit-scrollbar-thumb": {
    backgroundColor: "#cccccc",
    borderRadius: "4px",
    "&:hover": {
      backgroundColor: "#999999",
    },
  },
}))

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(2.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1),
  marginBottom: theme.spacing(2),
  background: theme.palette.background.paper,
}))

const PreviewContainer = styled(Box)(({ theme }) => ({
  marginTop: theme.spacing(2),
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1),
  background: theme.palette.background.paper,
}))

const expandHexColor = (color: string): string => {
  if (color.length === 4 && color.startsWith("#")) {
    const r = color[1]
    const g = color[2]
    const b = color[3]
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return color
}

const uiTheme = createTheme({
  typography: {
    fontFamily: `'Century Gothic', sans-serif`,
    allVariants: {
      fontSize: "13px",
    },
  },
})

const CustomizationDialog: React.FC<CustomizationDialogProps> = ({ isOpen, onClose, settings, onApply, traces }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("general")
  const [selectedTrace, setSelectedTrace] = useState<string>(() => traces[0]?.name || "")

  const availableFonts = ["Arial", "Helvetica", "Times New Roman", "Courier New", "Century Gothic"]
  const plotStyles = ["Area", "Bar", "Line", "Points", "Points-Line", "Points-Spline", "Spline"]

  const navigationItems = [
    { id: "general", label: "General", icon: <SettingsIcon /> },
    { id: "font", label: "Font", icon: <FontDownloadIcon /> },
    { id: "color", label: "Color", icon: <PaletteIcon /> },
    { id: "styles", label: "Styles", icon: <StyleIcon /> },
    { id: "plot", label: "Plot", icon: <ShowChartIcon /> },
  ]

  const [localSettings, setLocalSettings] = useState<CustomizationSettings>(() => {
    const initialPlotStyles: { [traceName: string]: string } = {}
    const initialLineTypes: { [traceName: string]: string } = {}
    const initialPointTypes: { [traceName: string]: string } = {}

    traces.forEach((trace) => {
      if (trace.name) {
        initialPlotStyles[trace.name] = settings.plotStyles?.[trace.name] || "Line"
        initialLineTypes[trace.name] = settings.lineTypes?.[trace.name] || "solid"
        initialPointTypes[trace.name] = settings.pointTypes?.[trace.name] || "circle"
      }
    })

    return {
      ...settings,
      mainTitle: settings.mainTitle || "",
      subTitle: settings.subTitle || "",
      viewingStyle: settings.viewingStyle || "color",
      gridLines: settings.gridLines || "both",
      fontStyle: settings.fontStyle || "medium",
      backgroundColor: expandHexColor(settings.backgroundColor || "#ffffff"),
      fontFamily: availableFonts.includes(settings.fontFamily || "") ? settings.fontFamily : "Century Gothic",
      fontSize: settings.fontSize || 12,
      enableMarkers: settings.enableMarkers !== undefined ? settings.enableMarkers : false,
      lineWidth: settings.lineWidth || 2,
      showRangeSlider: settings.showRangeSlider !== undefined ? settings.showRangeSlider : false,
      deskForeground: expandHexColor(settings.deskForeground || "#000000"),
      graphForeground: expandHexColor(settings.graphForeground || "#000000"),
      graphBackground: expandHexColor(settings.graphBackground || "#ffffff"),
      quickStyle: settings.quickStyle || "light",
      quickStyleOption: settings.quickStyleOption || "inset",
      plotStyles: initialPlotStyles,
      lineTypes: initialLineTypes,
      pointTypes: initialPointTypes,
      isBold: settings.isBold || false,
      isItalic: settings.isItalic || false,
      isUnderline: settings.isUnderline || false,
    }
  })

  // Set default to "solid" for all color modes
  const [colorModes, setColorModes] = useState<{
    deskForeground: string
    graphForeground: string
    graphBackground: string
  }>({
    deskForeground: settings.deskForegroundMode || "solid",
    graphForeground: settings.graphForegroundMode || "solid",
    graphBackground: settings.graphBackgroundMode || "solid",
  })

  const [gradientColors, setGradientColors] = useState<{
    deskForeground: { start: string; end: string }
    graphForeground: { start: string; end: string }
    graphBackground: { start: string; end: string }
  }>({
    deskForeground: settings.deskForegroundGradient || { start: "#000000", end: "#ffffff" },
    graphForeground: settings.graphForegroundGradient || { start: "#000000", end: "#666666" },
    graphBackground: settings.graphBackgroundGradient || { start: "#ffffff", end: "#f5f5f5" },
  })

  const [showColorPicker, setShowColorPicker] = useState<{
    attribute: keyof typeof colorModes | ""
    type: string // 'solid', 'gradient-start', 'gradient-end'
    anchorEl: HTMLElement | null
  }>({
    attribute: "",
    type: "", // 'solid', 'gradient-start', 'gradient-end'
    anchorEl: null,
  })

  const colorPalette = [
    // Grays
    ["#ffffff", "#f5f5f5", "#eeeeee", "#e0e0e0", "#bdbdbd", "#9e9e9e", "#757575", "#616161", "#424242", "#212121"],
    // Colors row 1
    ["#f44336", "#ff9800", "#ffeb3b", "#4caf50", "#00bcd4", "#2196f3", "#3f51b5", "#9c27b0", "#e91e63", "#f44336"],
    // Colors row 2 (lighter)
    ["#ffcdd2", "#ffe0b2", "#fff9c4", "#c8e6c9", "#b2ebf2", "#bbdefb", "#c5cae9", "#e1bee7", "#f8bbd9", "#ffcdd2"],
    // Colors row 3 (light)
    ["#ffebee", "#fff3e0", "#fffde7", "#e8f5e8", "#e0f2f1", "#e3f2fd", "#e8eaf6", "#f3e5f5", "#fce4ec", "#ffebee"],
    // Colors row 4 (medium)
    ["#ef5350", "#ff9800", "#ffeb3b", "#66bb6a", "#26c6da", "#42a5f5", "#5c6bc0", "#ab47bc", "#ec407a", "#ef5350"],
    // Colors row 5 (darker)
    ["#d32f2f", "#f57c00", "#fbc02d", "#388e3c", "#0097a7", "#1976d2", "#303f9f", "#7b1fa2", "#c2185b", "#d32f2f"],
    // Colors row 6 (darkest)
    ["#b71c1c", "#e65100", "#f57f17", "#1b5e20", "#006064", "#0d47a1", "#1a237e", "#4a148c", "#880e4f", "#b71c1c"],
  ]

  const handleApply = () => {
    const fontSizeMap = {
      small: 10,
      medium: 12,
      large: 14,
    }
    const fontSize = fontSizeMap[localSettings.fontStyle || "medium"]
    
    // Prepare gradient settings
    const gradientSettings: Partial<CustomizationSettings> = {}
    
    // Add gradient colors and modes for each attribute
    Object.keys(colorModes).forEach((key) => {
      const attributeKey = key as keyof typeof colorModes
      const mode = colorModes[attributeKey]
      
      if (mode === "gradient") {
        gradientSettings[`${attributeKey}Gradient` as keyof CustomizationSettings] = gradientColors[attributeKey]
        gradientSettings[`${attributeKey}Mode` as keyof CustomizationSettings] = "gradient"
      } else {
        gradientSettings[`${attributeKey}Mode` as keyof CustomizationSettings] = "solid"
      }
    })
    
    const updatedSettings: CustomizationSettings = {
      ...settings,
      ...localSettings,
      ...gradientSettings,
      fontSize,
      fontFamily: localSettings.fontFamily,
      isBold: localSettings.isBold,
      isItalic: localSettings.isItalic,
      isUnderline: localSettings.isUnderline,
      showGrid: localSettings.gridLines !== "none",
      showXGrid: localSettings.gridLines === "both" || localSettings.gridLines === "x",
      showYGrid: localSettings.gridLines === "both" || localSettings.gridLines === "y",
      mainTitle: localSettings.mainTitle,
      subTitle: localSettings.subTitle,
      plotStyles: localSettings.plotStyles,
      lineTypes: localSettings.lineTypes,
      pointTypes: localSettings.pointTypes,
    }
    onApply(updatedSettings)
  }

  const handleResetColors = () => {
    setLocalSettings({
      ...localSettings,
      deskForeground: "#000000",
      graphForeground: "#000000",
      graphBackground: "#ffffff",
      quickStyle: "light",
      quickStyleOption: "inset",
    })
    
    // Reset color modes to solid
    setColorModes({
      deskForeground: "solid",
      graphForeground: "solid",
      graphBackground: "solid",
    })
    
    // Reset gradient colors to defaults
    setGradientColors({
      deskForeground: { start: "#000000", end: "#ffffff" },
      graphForeground: { start: "#000000", end: "#666666" },
      graphBackground: { start: "#ffffff", end: "#f5f5f5" },
    })
  }

  const applyQuickStyle = (style: "light" | "medium" | "dark", option: "inset" | "line" | "noBorder") => {
    let newSettings: Partial<CustomizationSettings> = { quickStyle: style, quickStyleOption: option }
    if (style === "light") {
      newSettings = {
        ...newSettings,
        deskForeground: "#000000",
        graphForeground: "#000000",
        graphBackground: "#f5f5f5",
      }
    } else if (style === "medium") {
      newSettings = {
        ...newSettings,
        deskForeground: "#000000",
        graphForeground: "#000000",
        graphBackground: "#e0e0e0",
      }
    } else if (style === "dark") {
      newSettings = {
        ...newSettings,
        deskForeground: "#ffffff",
        graphForeground: "#ffffff",
        graphBackground: "#505050",
      }
    }
    setLocalSettings({ ...localSettings, ...newSettings })
    
    // Set all color modes to solid when applying quick styles
    setColorModes({
      deskForeground: "solid",
      graphForeground: "solid",
      graphBackground: "solid",
    })
  }

  const handlePlotStyleChange = (traceName: string, style: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      plotStyles: {
        ...prev.plotStyles,
        [traceName]: style,
      },
    }))
  }

  const handleLineTypeChange = (traceName: string, type: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      lineTypes: {
        ...prev.lineTypes,
        [traceName]: type,
      },
    }))
  }

  const handlePointTypeChange = (traceName: string, type: string) => {
    setLocalSettings((prev) => ({
      ...prev,
      pointTypes: {
        ...prev.pointTypes,
        [traceName]: type,
      },
    }))
  }

  const getPreviewTextStyle = () => ({
    fontFamily: localSettings.fontFamily,
    fontSize: `${localSettings.fontSize}px`,
    fontWeight: localSettings.isBold ? "bold" : "normal",
    fontStyle: localSettings.isItalic ? "italic" : "normal",
    textDecoration: localSettings.isUnderline ? "underline" : "none",
    color: localSettings.deskForeground,
  })

  const handleColorModeChange = (attribute: keyof typeof colorModes, mode: string) => {
    setColorModes((prev) => ({
      ...prev,
      [attribute]: mode,
    }))
  }

  const handleColorPickerOpen = (attribute: keyof typeof colorModes, type: string, event: any) => {
    setShowColorPicker({
      attribute,
      type,
      anchorEl: event.currentTarget,
    })
  }

  const handleColorPickerClose = () => {
    setShowColorPicker({
      attribute: "",
      type: "",
      anchorEl: null,
    })
  }

  const handleColorSelect = (color: string) => {
    const { attribute, type } = showColorPicker

    if (attribute && type === "solid") {
      setLocalSettings((prev) => ({
        ...prev,
        [attribute]: color,
      }))
    } else if (attribute && type === "gradient-start") {
      setGradientColors((prev) => ({
        ...prev,
        [attribute]: { ...prev[attribute], start: color },
      }))
    } else if (attribute && type === "gradient-end") {
      setGradientColors((prev) => ({
        ...prev,
        [attribute]: { ...prev[attribute], end: color },
      }))
    }

    handleColorPickerClose()
  }

  const renderContent = () => {
    switch (activeTab) {
      case "general":
        return (
          <Box>
            <Box sx={{ mb: 3 }}>
              <TextField
                fullWidth
                label="Main Title"
                value={localSettings.mainTitle}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setLocalSettings({ ...localSettings, mainTitle: e.target.value })
                }
                variant="outlined"
                size="small"
              />
            </Box>         
            <StyledPaper elevation={0}>
              <FormControl component="fieldset">
                <FormLabel component="legend" sx={{ mb: 1, fontWeight: 600, fontSize: "0.875rem" }}>
                  Grid Lines
                </FormLabel>
                <RadioGroup
                  value={localSettings.gridLines}
                  onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    setLocalSettings({ ...localSettings, gridLines: e.target.value as "both" | "y" | "x" | "none" })
                  }
                >
                  {["both", "y", "x", "none"].map((line) => (
                    <FormControlLabel
                      key={line}
                      value={line}
                      control={<Radio />}
                      label={line.charAt(0).toUpperCase() + line.slice(1)}
                    />
                  ))}
                </RadioGroup>
              </FormControl>
            </StyledPaper>
          </Box>
        )

      case "font":
        return (
          <Box>
            <Box sx={{ mb: 3 }}>
              <FormControl fullWidth>
                <FormLabel sx={{ mb: 1, fontSize: "0.875rem" }}>Font Family</FormLabel>
                <Select
                  value={localSettings.fontFamily}
                  onChange={(e) => setLocalSettings({ ...localSettings, fontFamily: e.target.value })}
                  size="small"
                >
                  {availableFonts.map((font) => (
                    <MenuItem key={font} value={font}>
                      {font}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
            <StyledPaper elevation={0}>
              <FormControl component="fieldset">
                <FormLabel component="legend" sx={{ mb: 1, fontWeight: 600, fontSize: "0.875rem" }}>
                  Font Size
                </FormLabel>
                <RadioGroup
                  row
                  value={localSettings.fontStyle}
                  onChange={(e) => {
                    const fontSizeMap = { small: 10, medium: 12, large: 14 }
                    const selectedFontStyle = e.target.value as "small" | "medium" | "large"
                    setLocalSettings({
                      ...localSettings,
                      fontStyle: selectedFontStyle,
                      fontSize: fontSizeMap[selectedFontStyle],
                    })
                  }}
                >
                  {["small", "medium", "large"].map((size) => (
                    <FormControlLabel
                      key={size}
                      value={size}
                      control={<Radio />}
                      label={size.charAt(0).toUpperCase() + size.slice(1)}
                    />
                  ))}
                </RadioGroup>
              </FormControl>
            </StyledPaper>
            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Text Format
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={localSettings.isBold || false}
                    onChange={(e) => setLocalSettings({ ...localSettings, isBold: e.target.checked })}
                  />
                }
                label="Bold"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={localSettings.isItalic || false}
                    onChange={(e) => setLocalSettings({ ...localSettings, isItalic: e.target.checked })}
                  />
                }
                label="Italic"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={localSettings.isUnderline || false}
                    onChange={(e) => setLocalSettings({ ...localSettings, isUnderline: e.target.checked })}
                  />
                }
                label="Underline"
              />
            </Box>
            <PreviewContainer>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
                Preview
              </Typography>
              <Typography sx={getPreviewTextStyle()}>ABCabc</Typography>
            </PreviewContainer>
          </Box>
        )

      case "color":
        return (
          <Box>
            <StyledPaper elevation={0}>
              <FormLabel component="legend" sx={{ mb: 2, fontWeight: 600, fontSize: "0.875rem" }}>
                Graph Attributes
              </FormLabel>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {/* Graph Background: dropdown for solid/gradient and color pickers for selected mode */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2" sx={{ minWidth: 140, fontSize: "0.875rem" }}>
                    Graph Background
                  </Typography>
                  <Select
                    value={colorModes.graphBackground}
                    onChange={(e) => handleColorModeChange("graphBackground", e.target.value)}
                    size="small"
                    sx={{ minWidth: 120 }}
                  >
                    <MenuItem value="solid">Solid</MenuItem>
                    <MenuItem value="gradient">Gradient</MenuItem>
                  </Select>
                  {colorModes.graphBackground === "solid" ? (
                    <Box
                      onClick={(e) => handleColorPickerOpen("graphBackground", "solid", e)}
                      sx={{
                        width: 40,
                        height: 40,
                        backgroundColor: localSettings.graphBackground,
                        border: "2px solid #e0e0e0",
                        borderRadius: "4px",
                        cursor: "pointer",
                        "&:hover": {
                          borderColor: "#2196f3",
                        },
                      }}
                    />
                  ) : (
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Box
                        onClick={(e) => handleColorPickerOpen("graphBackground", "gradient-start", e)}
                        sx={{
                          width: 40,
                          height: 40,
                          backgroundColor: gradientColors.graphBackground?.start,
                          border: "2px solid #e0e0e0",
                          borderRadius: "4px",
                          cursor: "pointer",
                          "&:hover": {
                            borderColor: "#2196f3",
                          },
                        }}
                      />
                      <Box
                        onClick={(e) => handleColorPickerOpen("graphBackground", "gradient-end", e)}
                        sx={{
                          width: 40,
                          height: 40,
                          backgroundColor: gradientColors.graphBackground?.end,
                          border: "2px solid #e0e0e0",
                          borderRadius: "4px",
                          cursor: "pointer",
                          "&:hover": {
                            borderColor: "#2196f3",
                          },
                        }}
                      />
                    </Box>
                  )}
                </Box>
                {/* Graph Foreground: color picker only */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2" sx={{ minWidth: 140, fontSize: "0.875rem" }}>
                    Graph Foreground
                  </Typography>
                  <Box
                    onClick={(e) => handleColorPickerOpen("graphForeground", "solid", e)}
                    sx={{
                      width: 40,
                      height: 40,
                      backgroundColor: localSettings.graphForeground,
                      border: "2px solid #e0e0e0",
                      borderRadius: "4px",
                      cursor: "pointer",
                      "&:hover": {
                        borderColor: "#2196f3",
                      },
                    }}
                  />
                </Box>
                {/* Desk Foreground: color picker only */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Typography variant="body2" sx={{ minWidth: 140, fontSize: "0.875rem" }}>
                    Desk Foreground
                  </Typography>
                  <Box
                    onClick={(e) => handleColorPickerOpen("deskForeground", "solid", e)}
                    sx={{
                      width: 40,
                      height: 40,
                      backgroundColor: localSettings.deskForeground,
                      border: "2px solid #e0e0e0",
                      borderRadius: "4px",
                      cursor: "pointer",
                      "&:hover": {
                        borderColor: "#2196f3",
                      },
                    }}
                  />
                </Box>
              </Box>
            </StyledPaper>

            {/* Color Picker Popover */}
            <Dialog
              open={Boolean(showColorPicker.anchorEl)}
              onClose={handleColorPickerClose}
              PaperProps={{
                sx: {
                  p: 2,
                  minWidth: 280,
                  maxWidth: 320,
                },
              }}
            >
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 600 }}>
                  Choose Color
                </Typography>

                {/* Color Palette Grid */}
                <Box sx={{ mb: 2 }}>
                  {colorPalette.map((row, rowIndex) => (
                    <Box key={rowIndex} sx={{ display: "flex", gap: 0.5, mb: 0.5 }}>
                      {row.map((color, colIndex) => (
                        <Box
                          key={color + '-' + rowIndex + '-' + colIndex}
                          onClick={() => handleColorSelect(color)}
                          sx={{
                            width: 24,
                            height: 24,
                            backgroundColor: color,
                            border: "1px solid #e0e0e0",
                            borderRadius: "2px",
                            cursor: "pointer",
                            "&:hover": {
                              transform: "scale(1.1)",
                              zIndex: 1,
                              position: "relative",
                              boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                            },
                          }}
                        />
                      ))}
                    </Box>
                  ))}
                </Box>

                {/* Custom Color Input */}
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 1, mt: 2, pt: 2, borderTop: "1px solid #e0e0e0" }}
                >
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      backgroundColor: "#666666",
                      border: "1px solid #e0e0e0",
                      borderRadius: "4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "18px",
                      color: "white",
                      cursor: "pointer",
                    }}
                  >
                    +
                  </Box>
                  <TextField
                    type="color"
                    size="small"
                    onChange={(e) => handleColorSelect(e.target.value)}
                    sx={{ flex: 1 }}
                  />
                </Box>
              </Box>
            </Dialog>

            <StyledPaper elevation={0} sx={{ mt: 2 }}>
              <FormLabel component="legend" sx={{ mb: 2, fontWeight: 600, fontSize: "0.875rem" }}>
                Quick Styles
              </FormLabel>
              <Box sx={{ display: "flex", gap: 2 }}>
                <Box sx={{ flex: 1, textAlign: "center" }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Light
                  </Typography>
                  <Box sx={{ display: "flex", justifyContent: "center", gap: 1, mb: 1 }}>
                    <Box sx={{ width: 20, height: 20, bgcolor: "#ffffff", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#e0e0e0", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#d0d0d0", border: "1px solid #000" }} />
                  </Box>
                  <RadioGroup
                    value={localSettings.quickStyle === "light" ? localSettings.quickStyleOption : ""}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      applyQuickStyle("light", e.target.value as "inset" | "line" | "noBorder")
                    }
                  >
                    <FormControlLabel value="inset" control={<Radio />} label="Inset" />
                    <FormControlLabel value="line" control={<Radio />} label="Line" />
                    <FormControlLabel value="noBorder" control={<Radio />} label="No Border" />
                  </RadioGroup>
                </Box>
                <Box sx={{ flex: 1, textAlign: "center" }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Medium
                  </Typography>
                  <Box sx={{ display: "flex", justifyContent: "center", gap: 1, mb: 1 }}>
                    <Box sx={{ width: 20, height: 20, bgcolor: "#d0d0d0", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#b0b0b0", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#a0a0a0", border: "1px solid #000" }} />
                  </Box>
                  <RadioGroup
                    value={localSettings.quickStyle === "medium" ? localSettings.quickStyleOption : ""}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      applyQuickStyle("medium", e.target.value as "inset" | "line" | "noBorder")
                    }
                  >
                    <FormControlLabel value="inset" control={<Radio />} label="Inset" />
                    <FormControlLabel value="line" control={<Radio />} label="Line" />
                    <FormControlLabel value="noBorder" control={<Radio />} label="No Border" />
                  </RadioGroup>
                </Box>
                <Box sx={{ flex: 1, textAlign: "center" }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Dark
                  </Typography>
                  <Box sx={{ display: "flex", justifyContent: "center", gap: 1, mb: 1 }}>
                    <Box sx={{ width: 20, height: 20, bgcolor: "#404040", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#303030", border: "1px solid #000" }} />
                    <Box sx={{ width: 20, height: 20, bgcolor: "#202020", border: "1px solid #000" }} />
                  </Box>
                  <RadioGroup
                    value={localSettings.quickStyle === "dark" ? localSettings.quickStyleOption : ""}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      applyQuickStyle("dark", e.target.value as "inset" | "line" | "noBorder")
                    }
                  >
                    <FormControlLabel value="inset" control={<Radio />} label="Inset" />
                    <FormControlLabel value="line" control={<Radio />} label="Line" />
                    <FormControlLabel value="noBorder" control={<Radio />} label="No Border" />
                  </RadioGroup>
                </Box>
              </Box>
            </StyledPaper>
            <Button onClick={handleResetColors} variant="outlined" color="secondary" sx={{ mt: 2 }}>
              Reset Colors
            </Button>
          </Box>
        )

      case "styles":
        return (
          <Box>
            <StyledPaper elevation={0}>
              <FormLabel component="legend" sx={{ mb: 2, fontWeight: 600, fontSize: "0.875rem" }}>
                Plot Styles
              </FormLabel>
              <Box sx={{ display: "flex", gap: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    All Subsets
                  </Typography>
                  <Select
                    fullWidth
                    value={selectedTrace}
                    onChange={(e) => setSelectedTrace(e.target.value as string)}
                    size="small"
                  >
                    {traces.map((trace, idx) => (
                      <MenuItem key={trace.name || `trace-${idx}`} value={trace.name || `Trace ${idx + 1}`}>
                        {trace.name || `Trace ${idx + 1}`}
                      </MenuItem>
                    ))}
                  </Select>
                  {/* Move Plot Style dropdown here, below All Subsets */}
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      Plot Style
                    </Typography>
                    <Select
                      fullWidth
                      value={selectedTrace ? localSettings.plotStyles?.[selectedTrace] || "Line" : "Line"}
                      onChange={(e) => {
                        if (selectedTrace) {
                          handlePlotStyleChange(selectedTrace, e.target.value as string)
                        }
                      }}
                      size="small"
                    >
                      {plotStyles.map((style) => (
                        <MenuItem key={style} value={style}>
                          {style}
                        </MenuItem>
                      ))}
                    </Select>
                  </Box>
                </Box>
              </Box>
            </StyledPaper>
          </Box>
        )

      case "plot":
        return (
          <Box>
            <StyledPaper elevation={0}>
              <FormLabel component="legend" sx={{ mb: 2, fontWeight: 600, fontSize: "0.875rem" }}>
                Plot Settings
              </FormLabel>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    All Subsets
                  </Typography>
                  <Select
                    fullWidth
                    value={selectedTrace}
                    onChange={(e) => setSelectedTrace(e.target.value as string)}
                    size="small"
                  >
                    {traces.map((trace) => (
                      <MenuItem key={trace.name || crypto.randomUUID()} value={trace.name || "Unnamed"}>
                        {trace.name || "Unnamed"}
                      </MenuItem>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Line Type
                  </Typography>
                  <Select
                    fullWidth
                    value={selectedTrace ? localSettings.lineTypes?.[selectedTrace] || "solid" : "solid"}
                    onChange={(e) => {
                      if (selectedTrace) {
                        handleLineTypeChange(selectedTrace, e.target.value as string)
                      }
                    }}
                    size="small"
                  >
                    {lineTypes.map((item) => (
                      <MenuItem
                        key={item.value}
                        value={item.value}
                        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}
                      >
                        <LineTypeSymbol type={item.value} />
                        <Typography>{item.label}</Typography>
                      </MenuItem>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Point Type
                  </Typography>
                  <Select
                    fullWidth
                    value={selectedTrace ? localSettings.pointTypes?.[selectedTrace] || "circle" : "circle"}
                    onChange={(e) => {
                      if (selectedTrace) {
                        handlePointTypeChange(selectedTrace, e.target.value as string)
                      }
                    }}
                    size="small"
                  >
                    {pointTypes.map((item) => (
                      <MenuItem
                        key={item.value}
                        value={item.value}
                        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}
                      >
                        <PointTypeSymbol type={item.value} />
                        <Typography>{item.label}</Typography>
                      </MenuItem>
                    ))}
                  </Select>
                </Box>
              </Box>
            </StyledPaper>
          </Box>
        )

      default:
        return null
    }
  }

  if (!isOpen) return null

  return (
    <ThemeProvider theme={uiTheme}>
      <StyledDialog open={isOpen} onClose={onClose} aria-labelledby="customization-dialog-title">
        <DialogTitle
          component="div"
          id="customization-dialog-title"
          sx={{
            m: 0,
            p: 2,
            backgroundColor: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #E3E7EA",
          }}
        >
          <Typography variant="h6">Chart settings</Typography>
          <IconButton
            onClick={onClose}
            size="small"
            sx={{
              color: "#666666",
              "&:hover": {
                backgroundColor: "rgba(0, 0, 0, 0.04)",
              },
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <Box sx={{ display: "flex", flex: 1, overflow: "hidden" }}>
          <SidebarContainer>
            <List sx={{ py: 0 }}>
              {navigationItems.map((item) => (
                <ListItem key={item.id} disablePadding>
                  <ListItemButton
                    selected={activeTab === item.id}
                    onClick={() => setActiveTab(item.id as ActiveTab)}
                    sx={{
                      py: 1.5,
                      px: 2,
                      "&.Mui-selected": {
                        backgroundColor: "var(--color-background-accent)",
                        color: "white",
                        "& .MuiListItemIcon-root": {
                          color: "white",
                        },
                        "&:hover": {
                          backgroundColor: "var(--color-background-accent)",
                        },
                      },
                      "&:hover": {
                        backgroundColor: "rgba(0, 0, 0, 0.04)",
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 36,
                        color: activeTab === item.id ? "white" : "inherit",
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{
                        fontSize: "14px",
                        fontWeight: activeTab === item.id ? 600 : 400,
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </SidebarContainer>

          <ContentContainer>{renderContent()}</ContentContainer>
        </Box>

        <DialogActions sx={{ p: 2, borderTop: "1px solid #E3E7EA", backgroundColor: "#ffffff", gap: 1, mr: 1 }}>
          <Button
            onClick={onClose}
            variant="outlined"
            sx={{
              color: "#666666",
              borderColor: "#E3E7EA",
              textTransform: "none",
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              handleApply()
              onClose()
            }}
            variant="contained"
            sx={{
              backgroundColor: "var(--color-background-accent)",
              color: "white",
              textTransform: "none",
              "&:hover": {
                backgroundColor: "var(--color-background-accent)",
              },
            }}
          >
            Ok
          </Button>
        </DialogActions>
      </StyledDialog>
    </ThemeProvider>
  )
}

export default CustomizationDialog
