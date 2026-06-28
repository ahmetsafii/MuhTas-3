import { StyleSheet } from 'react-native';

export default StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16, 
    right: 16, 
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  content: {
    flexDirection: 'row',
    backgroundColor: '#1A192D', // Dark glass look to match login
    width: '100%',
    height: 65, 
    borderRadius: 24, 
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10, // Slightly reduced padding so buttons have room
    
    // Subtle border to stand out against the #121121 app background
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)', 
  },
  tabItem: {
    flex: 1, // This ensures all 5 buttons get equal space
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.5)', // Dimmed text
    marginTop: 4,
  },
  tabLabelFocused: {
    color: '#4d43e5', // Primary blue/purple
    fontWeight: 'bold',
  },
});