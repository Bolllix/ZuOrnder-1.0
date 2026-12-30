Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

strDesktop = WshShell.SpecialFolders("Desktop")
strCurrentDir = fso.GetParentFolderName(WScript.ScriptFullName)
strStarterPath = strCurrentDir & "\ZuORDNER starten.vbs"

If Not fso.FileExists(strCurrentDir & "\programm\zuordner-app.jar") Then
    MsgBox "Bitte zuerst die komplette ZIP-Datei entpacken.", vbExclamation, "ZuORDNER"
    WScript.Quit 1
End If

Set objShortcut = WshShell.CreateShortcut(strDesktop & "\ZuORDNER.lnk")
objShortcut.TargetPath = "wscript.exe"
objShortcut.Arguments = """" & strStarterPath & """"
objShortcut.WorkingDirectory = strCurrentDir
objShortcut.IconLocation = "shell32.dll,275"
objShortcut.Save

MsgBox "Das Symbol 'ZuORDNER' ist jetzt auf dem Desktop. Mit einem Doppelklick startest du das Programm.", vbInformation, "ZuORDNER Setup"
