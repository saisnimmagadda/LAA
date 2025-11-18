import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Typography,
  Box,
  Select,
  MenuItem,
  FormControl,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import NewGroupCreator from "./NewGroupCreator";
import type { Side } from "./NewGroupCreator";

export interface YAxisGroup {
  id: string;
  traces: string[];
  position: Side;
}

interface SplitAxisModalProps {
  isOpen: boolean;
  onClose: () => void;
  traces?: string[];
  yAxisGroups?: YAxisGroup[];
  setYAxisGroups: (groups: YAxisGroup[]) => void;
  onApply: (groups: YAxisGroup[]) => void;
}

const SplitAxisModal: React.FC<SplitAxisModalProps> = ({
  isOpen,
  onClose,
  traces = [],
  yAxisGroups: initialYAxisGroups = [],
  setYAxisGroups: setExternalYAxisGroups,
  onApply,
}) => {
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [selectedTrace, setSelectedTrace] = useState<string>("");
  const [yAxisGroups, setYAxisGroups] = useState<YAxisGroup[]>([]);
  const prevIsOpenRef = useRef<boolean>(isOpen);

  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      const initialGroups =
        initialYAxisGroups.length > 0
          ? initialYAxisGroups
          : [{ id: "Values", traces: traces, position: "left" as Side }];
      setYAxisGroups(initialGroups);
      setSelectedGroup(initialGroups[0]?.id || "");
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, initialYAxisGroups, traces]);

  const moveTraceToGroup = (traceName: string, targetGroup: string) => {
    if (!traceName || !targetGroup) return;

    setYAxisGroups((prevGroups) => {
      const updatedGroups = prevGroups.map((group) => ({
        ...group,
        traces: group.traces.filter((t) => t !== traceName),
      }));

      const targetGroupIndex = updatedGroups.findIndex((g) => g.id === targetGroup);
      if (targetGroupIndex !== -1) {
        updatedGroups[targetGroupIndex].traces.push(traceName);
      }

      return updatedGroups.filter((group) => group.traces.length > 0);
    });

    setSelectedTrace("");
  };

  // Now used in the NewGroupCreator component below.
  const handleCreateNewGroup = (newGroupName: string, newGroupSide: Side) => {
    if (!selectedTrace || !newGroupName.trim()) return;

    setYAxisGroups((prevGroups) => {
      const updatedGroups = [
        ...prevGroups.map((group) => ({
          ...group,
          traces: group.traces.filter((trace) => trace !== selectedTrace),
        })),
        { id: newGroupName, traces: [selectedTrace], position: newGroupSide },
      ].filter((group) => group.traces.length > 0);
      return updatedGroups;
    });

    setSelectedGroup(newGroupName);
    setSelectedTrace("");
  };

  const handleApply = () => {
    const validGroups = yAxisGroups.filter((group) => group.traces.length > 0);
    setExternalYAxisGroups(validGroups);
    onApply(validGroups);
    onClose();
  };

  const handleClose = () => {
    setSelectedGroup(initialYAxisGroups[0]?.id || "");
    setSelectedTrace("");
    setYAxisGroups(initialYAxisGroups);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
          slotProps={{
              paper: {
                  sx: {
                      borderRadius: '8px',
                      maxWidth: '400px'
                  }
              }
          }}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: '16px 20px',
          backgroundColor: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #E3E7EA',
        }}
      >
        <Typography
          variant="h6"
          sx={{
            fontSize: '1.1rem',
            fontWeight: 500,
            color: '#333333',
            fontFamily: 'Century Gothic',
          }}
        >
          Manage Y-Axis Groups
        </Typography>
        <IconButton
          onClick={handleClose}
          size="small"
          sx={{
            color: '#666666',
            padding: '4px',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
        >
          <CloseIcon sx={{ fontSize: '20px' }} />
        </IconButton>
      </DialogTitle>

      <DialogContent
        sx={{
          p: '20px',
          '&::-webkit-scrollbar': {
            width: '8px',
          },
          '&::-webkit-scrollbar-track': {
            backgroundColor: '#f5f5f5',
            borderRadius: '4px',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: '#cccccc',
            borderRadius: '4px',
            '&:hover': {
              backgroundColor: '#999999',
            },
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <FormControl>
            <Typography
              sx={{
                fontSize: '13px',
                color: '#666666',
                mb: 0.5,
                mt: 1,
                fontFamily: 'Century Gothic',
              }}
            >
              Select Y-Axis Group
            </Typography>
            <Select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              displayEmpty
              sx={{
                height: '40px',
                fontFamily: 'Century Gothic',
                '& .MuiSelect-select': {
                  fontFamily: 'Century Gothic',
                },
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              <MenuItem value="" disabled sx={{ fontFamily: 'Century Gothic' }}>
                Select Group
              </MenuItem>
              {yAxisGroups.map((group) => (
                <MenuItem key={group.id} value={group.id} sx={{ fontFamily: 'Century Gothic' }}>
                  {group.id}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <Typography
              sx={{
                fontSize: '13px',
                color: '#666666',
                mb: 0.5,
                fontFamily: 'Century Gothic',
              }}
            >
              Select Dataset
            </Typography>
            <Select
              value={selectedTrace}
              onChange={(e) => setSelectedTrace(e.target.value)}
              displayEmpty
              disabled={!selectedGroup}
              sx={{
                height: '40px',
                fontFamily: 'Century Gothic',
                '& .MuiSelect-select': {
                  fontFamily: 'Century Gothic',
                },
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              <MenuItem value="" disabled sx={{ fontFamily: 'Century Gothic' }}>
                Select Dataset
              </MenuItem>
              {yAxisGroups
                .find((group) => group.id === selectedGroup)
                ?.traces.map((trace, index) => (
                  <MenuItem key={index} value={trace} sx={{ fontFamily: 'Century Gothic' }}>
                    {trace}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>

          <FormControl>
            <Typography
              sx={{
                fontSize: '13px',
                color: '#666666',
                mb: 0.5,
                fontFamily: 'Century Gothic',
              }}
            >
              Move to Existing Group
            </Typography>
            <Select
              onChange={(e) => moveTraceToGroup(selectedTrace, e.target.value)}
              displayEmpty
              disabled={!selectedTrace}
              value=""
              sx={{
                height: '40px',
                fontFamily: 'Century Gothic',
                '& .MuiSelect-select': {
                  fontFamily: 'Century Gothic',
                },
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              <MenuItem value="" disabled sx={{ fontFamily: 'Century Gothic' }}>
                Move to Existing Group
              </MenuItem>
              {yAxisGroups
                .filter((group) => group.id !== selectedGroup)
                .map((group) => (
                  <MenuItem key={group.id} value={group.id} sx={{ fontFamily: 'Century Gothic' }}>
                    {group.id}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>

          {/* Include NewGroupCreator so that handleCreateNewGroup gets used */}
          {selectedTrace && (
            <NewGroupCreator
              selectedTrace={selectedTrace}
              onCreate={handleCreateNewGroup}
            />
          )}
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: '12px 20px',
          borderTop: '1px solid #E3E7EA',
          gap: 1,
        }}
      >
        <Button
          onClick={handleClose}
          variant="outlined"
          sx={{
            color: '#666666',
            borderColor: '#E3E7EA',
            textTransform: 'none',
            fontFamily: 'Century Gothic',
            '&:hover': {
              borderColor: '#666666',
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleApply}
          variant="contained"
          sx={{
            backgroundColor: '#666666',
            color: 'white',
            textTransform: 'none',
            fontFamily: 'Century Gothic',
            '&:hover': {
              backgroundColor: '#4d4d4d',
            },
          }}
        >
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SplitAxisModal;
