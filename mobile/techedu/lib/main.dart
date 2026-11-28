import 'package:flutter/material.dart';
import 'screens/auth_screen.dart';
import 'screens/shell_screen.dart';
import 'state/app_state.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const TechEduApp());
}

class TechEduApp extends StatefulWidget {
  const TechEduApp({super.key});

  @override
  State<TechEduApp> createState() => _TechEduAppState();
}

class _TechEduAppState extends State<TechEduApp> {
  final AppState _appState = AppState();

  @override
  void initState() {
    super.initState();
    _appState.init();
  }

  @override
  void dispose() {
    _appState.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _appState,
      builder: (context, _) {
        return MaterialApp(
          title: 'TechEdu',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightTheme,
          home: !_appState.initialized
              ? const Scaffold(body: Center(child: CircularProgressIndicator()))
              : _appState.isLoggedIn
                  ? ShellScreen(appState: _appState)
                  : AuthScreen(appState: _appState),
        );
      },
    );
  }
}
