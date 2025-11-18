import React, { useState, ChangeEvent } from "react";
import {
  Box,
  Typography,
  TextField,
  Select,
  MenuItem,
  Button,
  FormControl,
} from '@mui/material';

export type Side = "left" | "right";

interface NewGroupCreatorProps {
  selectedTrace: string;
  onCreate: (newGroupName: string, newGroupSide: Side) => void;
}

const NewGroupCreator: React.FC<NewGroupCreatorProps> = ({ selectedTrace, onCreate }) => {
  const [newGroupName, setNewGroupName] = useState<string>("");
  const [newGroupSide, setNewGroupSide] = useState<Side>("left");

  const handleCreate = () => {
    if (selectedTrace && newGroupName.trim()) {
      onCreate(newGroupName.trim(), newGroupSide);
      setNewGroupName("");
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography
        sx={{
          fontSize: '13px',
          color: '#666666',
          mb: 0.5,
          fontFamily: 'Century Gothic',
        }}
      >
        Or Create New Group
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <TextField
          type="text"
          placeholder="New Group Name"
          value={newGroupName}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setNewGroupName(e.target.value)}
          sx={{
            '& .MuiOutlinedInput-root': {
              height: '40px',
              fontFamily: 'Century Gothic',
              '& .MuiOutlinedInput-notchedOutline': {
                borderColor: '#E3E7EA',
              },
              '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: '#666666',
              },
              '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                borderColor: '#666666',
              },
            },
            '& .MuiInputBase-input': {
              fontFamily: 'Century Gothic',
            },
          }}
        />
        <FormControl>
          <Select
            value={newGroupSide}
            onChange={(e) => setNewGroupSide(e.target.value as Side)}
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
            <MenuItem value="left" sx={{ fontFamily: 'Century Gothic' }}>Left</MenuItem>
            <MenuItem value="right" sx={{ fontFamily: 'Century Gothic' }}>Right</MenuItem>
          </Select>
        </FormControl>
        <Button
          variant="contained"
          onClick={handleCreate}
          disabled={!selectedTrace || !newGroupName.trim()}
          sx={{
            backgroundColor: '#666666',
            color: 'white',
            textTransform: 'none',
            fontFamily: 'Century Gothic',
            height: '40px',
            '&:hover': {
              backgroundColor: '#4d4d4d',
            },
            '&:disabled': {
              backgroundColor: '#cccccc',
              color: '#999999',
            },
          }}
        >
          Create New Group
        </Button>
      </Box>
    </Box>
  );
};

export default NewGroupCreator;
