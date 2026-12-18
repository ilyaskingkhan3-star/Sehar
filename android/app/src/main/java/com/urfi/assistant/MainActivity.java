package com.urfi.assistant;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UrfiDeviceBridgePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
