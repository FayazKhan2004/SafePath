import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack 
      screenOptions={{ 
        headerShown: false,
        // Custom transition for smooth onboarding flow
        animationTypeForReplace: 'push',
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen 
        name="WelcomeScreen" 
        options={{
          title: "Welcome",
          // This should be the first screen in onboarding
        }}
      />
      <Stack.Screen 
        name="TutorialScreen" 
        options={{
          title: "Tutorial",
          // Tutorial/Features screen showing app capabilities
        }}
      />
      <Stack.Screen 
        name="PermissionsScreen" 
        options={{
          title: "Permissions",
          // Permissions request screen
        }}
      />
      <Stack.Screen 
        name="GuardianSetupScreen" 
        options={{
          title: "Guardian Setup",
          // Final setup step before main app
        }}
      />
    </Stack>
  );
}
