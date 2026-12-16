# Both apps of this project (flavors "operator" and "resident"). No JavascriptInterface classes exist in either, so nothing has to be
# kept for the WebView: the operator app's page talks to it through WebViewCompat.addWebMessageListener, and the residents' page
# through window.ArxResidentApp - a document-start script whose calls come back on the WebView's prompt channel (onJsPrompt) - neither
# needs reflection.
# Keep line numbers readable in crash reports from sideloaded builds.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
